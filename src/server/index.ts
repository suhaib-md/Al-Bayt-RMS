import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { Server } from 'socket.io';
import { readConfig } from './config.js';
import { createExecutor } from './db/executor.js';
import { createApp } from './app.js';
import { diagnosticLogger } from './diagnostics.js';
import { startPrintService } from './print-service.js';
import { startBackupService } from './backup-service.js';

const config = readConfig();
if (config.maintenance) throw new Error('Exit maintenance mode before starting the service.');
const executor = createExecutor(config);
try { await executor.health(); }
catch { await executor.close(); throw new Error('Database startup failed. Check environment, schema and ownership using the maintenance guide.'); }
const server = createServer(createApp(executor, config, diagnosticLogger(join(dirname(config.databasePath), 'logs', 'service.log'))));
const stopPrinting = startPrintService(executor);
const backups = startBackupService(executor, config);
const socketOrigins = new Set([`http://127.0.0.1:${config.port}`, `http://localhost:${config.port}`]);
const socketHosts = new Set([`127.0.0.1:${config.port}`, `localhost:${config.port}`]);
if (config.environment === 'development') socketOrigins.add('http://127.0.0.1:5173').add('http://localhost:5173');
const io = new Server(server, {
  allowRequest: (req, callback) => {
    if (typeof req.headers.origin === 'string') return callback(null, socketOrigins.has(req.headers.origin));
    const fetchSite = req.headers['sec-fetch-site'];
    callback(null, socketHosts.has(String(req.headers.host ?? '')) && (!fetchSite || ['same-origin', 'none'].includes(String(fetchSite))));
  },
});
async function broadcast() {
  try { io.emit('system:health', await executor.health()); }
  catch { io.disconnectSockets(true); }
}
io.on('connection', socket => { void executor.health().then(h => socket.emit('system:health', h)).catch(() => socket.disconnect(true)); });
const staffNamespace = io.of('/staff');
staffNamespace.use((socket, next) => {
  const raw = socket.handshake.headers.cookie ?? '';
  const token = raw.split(';').map(part => part.trim()).find(part => part.startsWith('rms_session='))?.slice('rms_session='.length);
  if (!token) return next(new Error('AUTH_REQUIRED'));
  let decoded: string;
  try { decoded = decodeURIComponent(token); }
  catch { return next(new Error('AUTH_REQUIRED')); }
  void executor.session(decoded, { requestId: `socket-${socket.id}`, sourceHash: 'socket-handshake' }, false, false, false)
    .then(session => { socket.data.sessionId = session.sessionId; socket.data.token = decoded; next(); })
    .catch(() => next(new Error('AUTH_REQUIRED')));
});
staffNamespace.on('connection', socket => { socket.emit('session:ready', { authenticated: true }); });
executor.onTablesChanged(version => {
  for (const socket of staffNamespace.sockets.values()) void executor.session(String(socket.data.token ?? ''), { requestId: `table-hint-${socket.id}`, sourceHash: 'table-hint' }, false, false, false)
    .then(session => { if (session.capabilities.includes('tables.view')) socket.emit('tables.changed', { version }); }).catch(() => socket.disconnect(true));
});
executor.onOrdersChanged(cursor => {
  for (const socket of staffNamespace.sockets.values()) void executor.session(String(socket.data.token ?? ''), { requestId: `order-hint-${socket.id}`, sourceHash: 'order-hint' }, false, false, false)
    .then(session => { if (session.capabilities.includes('orders.manage')) socket.emit('orders.changed', { cursor }); }).catch(() => socket.disconnect(true));
});
executor.onDayChanged(cursor => {
  for (const socket of staffNamespace.sockets.values()) void executor.session(String(socket.data.token ?? ''), { requestId: `day-hint-${socket.id}`, sourceHash: 'day-hint' }, false, false, false)
    .then(session => { if (session.capabilities.includes('business-day.view')) socket.emit('day.changed', { cursor }); }).catch(() => socket.disconnect(true));
});
const sessionTimer = setInterval(() => {
  for (const socket of staffNamespace.sockets.values()) {
    void executor.session(String(socket.data.token ?? ''), { requestId: `socket-check-${socket.id}`, sourceHash: 'socket-recheck' }, false, false, false)
      .catch(() => {
        socket.emit('session:invalid', { code: 'AUTH_REQUIRED' });
        socket.disconnect(true);
      });
  }
}, 5_000);
executor.onKitchenChanged(cursor=>{
  for(const socket of staffNamespace.sockets.values()) void executor.session(String(socket.data.token ?? ''),{requestId:`kitchen-hint-${socket.id}`,sourceHash:'kitchen-hint'},false,false,false).then(s=>{if(s.capabilities.some(c=>['orders.manage','kitchen.manage'].includes(c))) socket.emit('kitchen.changed',{cursor});}).catch(()=>socket.disconnect(true));
});
const timer = setInterval(() => { void broadcast(); }, 15_000);
server.listen(config.port, config.host, () => console.info(`Al Bayt RMS foundation (${config.environment}) at http://${config.host}:${config.port}`));
let closing = false;
function shutdown() {
  if (closing) return;
  closing = true; clearInterval(timer); clearInterval(sessionTimer);
  io.close(() => { void Promise.all([stopPrinting(), backups.stop()]).then(()=>executor.close()).catch(() => { process.exitCode = 1; }); });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
server.on('error', () => { console.error('Local service could not listen. Check the configured port.'); shutdown(); process.exitCode = 1; });
