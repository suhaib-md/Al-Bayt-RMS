import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { Server } from 'socket.io';
import { readConfig } from './config.js';
import { createExecutor } from './db/executor.js';
import { createApp } from './app.js';
import { diagnosticLogger } from './diagnostics.js';

const config = readConfig();
if (config.maintenance) throw new Error('Exit maintenance mode before starting the service.');
const executor = createExecutor(config);
try { await executor.health(); }
catch { await executor.close(); throw new Error('Database startup failed. Check environment, schema and ownership using the maintenance guide.'); }
const server = createServer(createApp(executor.health, config, diagnosticLogger(join(dirname(config.databasePath), 'logs', 'service.log'))));
const io = new Server(server, {
  // Health only; business rooms and detailed diagnostics require P04 authentication.
  allowRequest: (req, callback) => {
    const allowed = [`http://127.0.0.1:${config.port}`, `http://localhost:${config.port}`];
    if (config.environment === 'development') allowed.push('http://127.0.0.1:5173', 'http://localhost:5173');
    callback(null, !req.headers.origin || allowed.includes(req.headers.origin));
  },
});
async function broadcast() {
  try { io.emit('system:health', await executor.health()); }
  catch { io.disconnectSockets(true); }
}
io.on('connection', socket => { void executor.health().then(h => socket.emit('system:health', h)).catch(() => socket.disconnect(true)); });
const timer = setInterval(() => { void broadcast(); }, 15_000);
server.listen(config.port, config.host, () => console.info(`Al Bayt RMS foundation (${config.environment}) at http://${config.host}:${config.port}`));
let closing = false;
function shutdown() {
  if (closing) return;
  closing = true; clearInterval(timer);
  io.close(() => { void executor.close().catch(() => { process.exitCode = 1; }); });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
server.on('error', () => { console.error('Local service could not listen. Check the configured port.'); shutdown(); process.exitCode = 1; });
