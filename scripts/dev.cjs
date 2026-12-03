const path = require('node:path');
const { spawn } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const children = [];
let stopping = false;

function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (!child.pid || child.exitCode !== null) continue;
    if (process.platform === 'win32') {
      spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      try { process.kill(-child.pid, 'SIGTERM'); } catch {}
    }
  }
  process.exitCode = code;
}

for (const folder of ['backend', 'frontend']) {
  const child = spawn(process.platform === 'win32' ? 'npm run dev' : 'npm', process.platform === 'win32' ? [] : ['run', 'dev'], {
    cwd: path.join(root, folder),
    stdio: 'inherit',
    shell: process.platform === 'win32',
    detached: process.platform !== 'win32'
  });
  children.push(child);
  child.on('error', err => { console.error(err.message); stop(1); });
  child.on('exit', code => stop(code ?? 1));
}
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
