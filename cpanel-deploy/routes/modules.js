const express = require('express');
const { getModules } = require('../services/modules');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// Devuelve TODOS los módulos con "allowed". No se expone el ID de carpeta de Drive al navegador.
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { role, modules, permissions } = req.user;
    const list = await getModules();
    res.json(
      list.map(({ id, nombre, icono }) => {
        const allowed = role === 'admin' || modules.includes(id);
        const p = (permissions && permissions[id]) || {};
        // subir/eliminar solo informan qué botones mostrar; el servidor vuelve a comprobarlos en cada acción.
        return { id, nombre, icono, allowed, subir: allowed && (role === 'admin' || Boolean(p.subir)), eliminar: allowed && (role === 'admin' || Boolean(p.eliminar)), analizar: allowed && (role === 'admin' || Boolean(p.analizar)) };
      })
    );
  } catch (err) {
    next(err);
  }
});

module.exports = router;
  