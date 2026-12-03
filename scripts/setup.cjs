const fs = require('node:fs');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');

for (const folder of ['backend', 'frontend']) {
  const dir = path.join(root, folder);
  const env = path.join(dir, '.env');
  if (!fs.existsSync(env)) {
    let content = fs.readFileSync(path.join(dir, '.env.example'), 'utf8');
    if (folder === 'backend') {
      content = content.replace(/^JWT_SECRET=.*$/m, 'JWT_SECRET=' + randomBytes(32).toString('hex'));
    }
    fs.writeFileSync(env, content, { flag: 'wx', mode: 0o600 });
    console.log('Configuracion creada: ' + folder + '/.env');
  } else {
    console.log('Configuracion existente conservada: ' + folder + '/.env');
  }
  const result = spawnSync(process.platform === 'win32' ? 'npm ci' : 'npm', process.platform === 'win32' ? [] : ['ci'], { cwd: dir, stdio: 'inherit', shell: process.platform === 'win32' });
  if (result.error || result.status !== 0) {
    console.error('Error instalando ' + folder, result.error || '');
    process.exit(1);
  }
}
console.log('Instalacion completa. Ejecuta npm run dev con MongoDB iniciado.');
