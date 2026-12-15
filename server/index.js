require('dotenv').config();
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');

const missing = ['GOOGLE_CLIENT_ID', 'JWT_SECRET'].filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`Faltan variables de entorno: ${missing.join(', ')}. Revisa server/.env (ver .env.example).`);
  process.exit(1);
}

const authRoutes = require('./routes/auth');
const moduleRoutes = require('./routes/modules');
const adminRoutes = require('./routes/admin');
const vacanteRoutes = require('./routes/vacantes');
const analisisRoutes = require('./routes/analisis');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // detrás del proxy de cPanel/Passenger

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", 'https://accounts.google.com/gsi/client'],
        frameSrc: ["'self'", 'https://accounts.google.com/gsi/'], // 'self': vista previa de PDF dentro de la página
        connectSrc: ["'self'", 'https://accounts.google.com/gsi/'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://accounts.google.com/gsi/style', 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:', 'blob:', 'https://*.googleusercontent.com'],
      },
    },
    // Necesario para que el botón de Google (ventana emergente) pueda comunicarse con la página.
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
  })
);
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api/auth', authRoutes);
app.use('/api/modules', moduleRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', vacanteRoutes);
app.use('/api', analisisRoutes);
app.use('/api', (req, res) => res.status(404).json({ error: 'Ruta no encontrada.' }));

// Producción: sirve el build de React (carpeta server/public) con fallback para React Router.
const publicDir = path.join(__dirname, 'public');
if (fs.existsSync(path.join(publicDir, 'index.html'))) {
  // Los archivos de /assets llevan el hash en el nombre (nunca cambian): se comprimen una vez y el navegador los guarda un año.
  // Sin esto el visor de PDF (pdf.js, >1 MB) viaja sin comprimir y tarda en abrir, sobre todo con datos móviles.
  const packed = new Map(); // "br:/assets/x.js" -> Promise<Buffer>
  app.get(/^\/assets\/[\w.-]+\.(m?js|css)$/, async (req, res, next) => {
    const accept = String(req.headers['accept-encoding'] || '');
    const enc = /\bbr\b/.test(accept) ? 'br' : /\bgzip\b/.test(accept) ? 'gzip' : null;
    if (!enc) return next();
    const key = `${enc}:${req.path}`;
    try {
      if (!packed.has(key)) {
        packed.set(
          key,
          fs.promises.readFile(path.join(publicDir, req.path)).then(
            (buf) =>
              new Promise((resolve, reject) => {
                const done = (err, out) => (err ? reject(err) : resolve(out));
                if (enc === 'br') zlib.brotliCompress(buf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } }, done);
                else zlib.gzip(buf, { level: 9 }, done);
              })
          )
        );
      }
      const body = await packed.get(key);
      res.set({ 'Content-Encoding': enc, Vary: 'Accept-Encoding', 'Cache-Control': 'public, max-age=31536000, immutable' });
      res.type(path.extname(req.path)).send(body);
    } catch {
      packed.delete(key);
      next(); // archivo inexistente: lo resuelve express.static (404)
    }
  });
  app.use('/assets', express.static(path.join(publicDir, 'assets'), { maxAge: '1y', immutable: true }));
  app.use(express.static(publicDir));
  app.use((req, res) => res.sendFile(path.join(publicDir, 'index.html')));
}

// Manejo de errores sin filtrar detalles internos.
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Ocurrió un error en el servidor.' });
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`ATS API en http://localhost:${port}`));
