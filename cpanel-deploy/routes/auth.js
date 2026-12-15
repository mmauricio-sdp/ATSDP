const express = require('express');
const rateLimit = require('express-rate-limit');
const { OAuth2Client } = require('google-auth-library');
const { findUser } = require('../services/users');
const { signSession, setSessionCookie, clearSessionCookie, requireAuth } = require('../middleware/auth');

const router = express.Router();
const googleClient = new OAuth2Client();
const DOMAIN = (process.env.ALLOWED_DOMAIN || 'soldelpacifico.com.pe').toLowerCase();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.' },
});

// POST /api/auth/google  { credential }  ->  valida el ID token de Google y abre sesión
router.post('/google', loginLimiter, async (req, res) => {
  const credential = req.body && req.body.credential;
  if (typeof credential !== 'string' || !credential) {
    return res.status(400).json({ error: 'Falta la credencial de Google.' });
  }

  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    payload = ticket.getPayload();
  } catch (err) {
    return res.status(401).json({ error: 'No pudimos verificar tu cuenta de Google. Inténtalo de nuevo.' });
  }

  const email = String(payload.email || '').toLowerCase();
  const hd = String(payload.hd || '').toLowerCase();
  if (!payload.email_verified || hd !== DOMAIN || !email.endsWith(`@${DOMAIN}`)) {
    return res.status(403).json({ error: `Solo se permiten cuentas @${DOMAIN}.` });
  }

  let user;
  
  try {
    user = await findUser(email);
  } catch (err) {
    console.error('No se pudo consultar usuarios:', err.message);
    return res.status(503).json({ error: 'No pudimos consultar tus permisos. Inténtalo en unos segundos.' });
  }

  if (!user || !user.active) {
    return res.status(403).json({ error: 'Tu cuenta aún no tiene acceso al ATS. Escribe al área de Sistemas.' });
  }

  const name = payload.name || email;
  setSessionCookie(res, signSession({ email, name, role: user.role }));
  return res.json({ user: { email, name, role: user.role } });
});

router.get('/me', requireAuth, (req, res) => {
  const { email, name, role } = req.user;
  res.json({ user: { email, name, role } });
});

router.post('/logout', (req, res) => {
  clearSessionCookie(res);
  res.status(204).end();
});

module.exports = router;
