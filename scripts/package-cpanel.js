// Arma la carpeta "cpanel-deploy" lista para subir al hosting:
//   - código del servidor (sin node_modules ni .env)
//   - build de React dentro de /public
//   - tmp/restart.txt (Passenger reinicia la app al detectar el archivo nuevo)
// Uso (desde la raíz):  npm run build --prefix client && node scripts/package-cpanel.js
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const serverDir = path.join(root, 'server');
const distDir = path.join(root, 'client', 'dist');
const out = path.join(root, 'cpanel-deploy');

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  console.error('No existe client/dist. Ejecuta primero: npm run build --prefix client');
  process.exit(1);
}

fs.rmSync(out, { recursive: true, force: true });

fs.cpSync(serverDir, out, {
  recursive: true,
  filter: (src) => {
    const top = path.relative(serverDir, src).split(path.sep)[0];
    return !(top === 'node_modules' || top === 'public' || top.startsWith('.env') || top.endsWith('.log'));
  },
});
fs.cpSync(distDir, path.join(out, 'public'), { recursive: true });

// package.json de producción: arranque simple y Node >= 20
const pkgPath = path.join(out, 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
pkg.scripts = { start: 'node index.js' };
pkg.engines = { node: '>=20' };
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');

fs.mkdirSync(path.join(out, 'tmp'), { recursive: true });
fs.writeFileSync(path.join(out, 'tmp', 'restart.txt'), new Date().toISOString());

console.log('Listo. Sube el CONTENIDO de cpanel-deploy/ a la carpeta de tu app en cPanel.');
