// Genera el GOOGLE_REFRESH_TOKEN para Drive (una sola vez). Uso: npm run drive:auth
// Antes: detén el servidor (usa el mismo puerto) y pon GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET en server/.env.
// En Google Cloud, el cliente OAuth debe tener como URI de redirección: http://localhost:3000/oauth2callback
require('dotenv').config();
const http = require('http');
const { auth } = require('@googleapis/drive');

const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, ALLOWED_DOMAIN } = process.env;
if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
  console.error('Faltan GOOGLE_CLIENT_ID y/o GOOGLE_CLIENT_SECRET en server/.env');
  process.exit(1);
}

const PORT = 3000;
const oauth = new auth.OAuth2(GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, `http://localhost:${PORT}/oauth2callback`);
const url = oauth.generateAuthUrl({
  access_type: 'offline',
  prompt: 'consent', // fuerza a Google a entregar el refresh_token
  hd: ALLOWED_DOMAIN || undefined,
  scope: ['https://www.googleapis.com/auth/drive'], // completo: leer, subir, renombrar y enviar a la papelera
});

const server = http.createServer(async (req, res) => {
  const { pathname, searchParams } = new URL(req.url, `http://localhost:${PORT}`);
  if (pathname !== '/oauth2callback') {
    res.writeHead(404).end();
    return;
  }
  try {
    if (searchParams.get('error')) throw new Error(`Google devolvió: ${searchParams.get('error')}`);
    const { tokens } = await oauth.getToken(searchParams.get('code'));
    if (!tokens.refresh_token) throw new Error('Google no entregó refresh_token. Revoca el acceso en myaccount.google.com/permissions y reintenta.');
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Listo. Vuelve a la terminal y copia el token.');
    console.log('\nPega esto en server/.env (y en cPanel > Setup Node.js App):\n');
    console.log(`GOOGLE_REFRESH_TOKEN=${tokens.refresh_token}\n`);
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Error: ' + err.message);
    console.error(err.message);
  }
  server.close();
});

server.listen(PORT, () => console.log(`Abre este enlace e inicia sesión con la cuenta que ve las carpetas:\n\n${url}\n`));
