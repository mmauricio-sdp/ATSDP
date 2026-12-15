const jwt = require('jsonwebtoken');
const { findUser } = require('../services/users');

const COOKIE = 'ats_session';
const SESSION_HOURS = 8;
const isProd = process.env.NODE_ENV === 'production';

const cookieBase = { httpOnly: true, secure: isProd, sameSite: 'lax', path: '/' };

function signSession(user) {
  return jwt.sign({ name: user.name, role: user.role }, process.env.JWT_SECRET, {
    subject: user.email,
    expiresIn: `${SESSION_HOURS}h`,
  });
}

function setSessionCookie(res, token) {
  res.cookie(COOKIE, token, { ...cookieBase, maxAge: SESSION_HOURS * 60 * 60 * 1000 });
}

function clearSessionCookie(res) {
  res.clearCookie(COOKIE, cookieBase);
}

// Valida la sesión en CADA petición y vuelve a consultar al usuario, así un cambio
// de permisos o una baja se aplica de inmediato (de inmediato).
async function requireAuth(req, res, next) {
  const token = req.cookies && req.cookies[COOKIE];
  if (!token) return res.status(401).json({ error: 'Inicia sesión para continuar.' });

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    clearSessionCookie(res);
    return res.status(401).json({ error: 'Tu sesión venció. Inicia sesión de nuevo.' });
  }

  let user;
  try {
    user = await findUser(payload.sub);
  } catch (err) {
    // Si la base de datos falla NO cerramos la sesión de nadie: es un problema temporal.
    console.error('No se pudo consultar usuarios:', err.message);
    return res.status(503).json({ error: 'No pudimos consultar tus permisos. Inténtalo en unos segundos.' });
  }

  if (!user || !user.active) {
    clearSessionCookie(res);
    return res.status(401).json({ error: 'Tu acceso ya no está activo.' });
  }

  req.user = {
    email: user.email,
    name: payload.name || user.name || user.email,
    role: user.role,
    modules: user.modules,
    permissions: user.permissions,
  };
  return next();
}

module.exports = { signSession, setSessionCookie, clearSessionCookie, requireAuth };
