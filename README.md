# ATS (Sol del Pacífico)

Reclutamiento con IA: sedes RRHH > vacantes > CV en Google Drive, analizados con Claude.

## Desarrollo
1. Crear la base `doculinkats` e importar `database/ats.sql` (phpMyAdmin > Importar).
2. `server/.env` (copiar de `server/.env.example`) y `client/.env` (`VITE_GOOGLE_CLIENT_ID`).
3. `npm i` en la raíz, en `server/` y en `client/`.
4. `npm run dev` (API en :3000, cliente en :5173).

## Empaquetar para cPanel
`npm run build` y luego `node scripts/package-cpanel.js`; subir el contenido de `cpanel-deploy/`.
