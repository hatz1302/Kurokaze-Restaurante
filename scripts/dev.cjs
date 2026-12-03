const path = require('node:path');
const { spawn } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const windows = process.platform === 'win32';
const children = [];
let stopping = false;

function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of children) {
    if (!child.pid) continue;
    if (windows) {
      if (child.exitCode === null && child.signalCode === null) {
        const killer = spawn('taskkill.exe', ['/pid', String(child.pid), '/T', '/F'], {
          stdio: 'ignore', windowsHide: true
        });
        killer.on('error', () => child.kill());
      }
    } else {
      try { process.kill(-child.pid, 'SIGTERM'); } catch {}
    }
  }
}

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));

const services = [
  ['backend', 'node_modules/nodemon/bin/nodemon.js', 'server.js'],
  ['frontend', 'node_modules/vite/bin/vite.js']
];

for (const [folder, entry, ...args] of services) {
  const cwd = path.join(root, folder);
  const child = spawn(process.execPath, [path.join(cwd, entry), ...args], {
    cwd,
    stdio: ['ignore', 'inherit', 'inherit'],
    detached: !windows,
    windowsHide: true
  });
  children.push(child);
  child.on('error', err => { console.error(err.message); stop(1); });
  child.on('exit', (code, signal) => {
    if (!stopping) stop(signal === 'SIGINT' || code === 130 ? 0 : (code ?? 1));
  });
}
