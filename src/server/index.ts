import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { readConfig } from './config.js';
import { openDatabase, assertSchema, migrate } from './db/database.js';
import { createApp } from './app.js';
import { getHealth } from './health.js';

const config = readConfig();
const db = openDatabase(config.databasePath);
try {
  if (config.environment === 'production') assertSchema(db, config.environment);
  else migrate(db, config.environment);
} catch (error) { db.close(); throw error; }
const server = createServer(createApp(db, config));
const io = new Server(server, {
  // No business data is exposed. Staff authentication must precede operational events.
  allowRequest: (req, callback) => {
    const allowed = [`http://127.0.0.1:${config.port}`, `http://localhost:${config.port}`];
    if (config.environment === 'development') allowed.push('http://127.0.0.1:5173', 'http://localhost:5173');
    callback(null, !req.headers.origin || allowed.includes(req.headers.origin));
  },
});
io.on('connection', socket => { socket.emit('system:health', getHealth(db, config)); });
const timer = setInterval(() => io.emit('system:health', getHealth(db, config)), 15_000);
server.listen(config.port, config.host, () => {
  console.info(`Al Bayt RMS foundation (${config.environment}) at http://${config.host}:${config.port}`);
});
let closing = false;
function shutdown() {
  if (closing) return;
  closing = true;
  clearInterval(timer);
  io.close(() => { db.close(); });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
server.on('error', error => { console.error(error.message); shutdown(); process.exitCode = 1; });
