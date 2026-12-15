# Instrucciones del repositorio ATS (para GitHub Copilot)

ATS de reclutamiento con IA para RRHH de Sol del Pacífico: vacantes por sede, CV en Drive y análisis con Claude. Responde y comenta en español; los textos de la interfaz van en español, claros y directos.

## Stack y estructura
- Monorepo: `client/` (React + Vite + TypeScript, Tailwind CSS v3, React Router, TanStack Query, lucide-react) y `server/` (Node.js + Express 5, CommonJS).
- Producción: hosting cPanel compartido con "Setup Node.js App" (Passenger), Node 20 como máximo. Sin WebSockets, sin procesos en segundo plano, sin guardar archivos en disco (streaming).
- Express sirve `/api/*` y el build de React desde `server/public` (fallback a `index.html`).
- Datos: **MySQL de cPanel** con `mysql2/promise` (tablas `usuarios`, `modulos`, `permisos`, `log`, `vacantes`, `postulantes`, `analisis`; ver `database/ats.sql`). Archivos: Google Drive con OAuth (refresh token, sin cuenta de servicio) con `@googleapis/drive`. IA: `@anthropic-ai/sdk` (`ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`).
- Con `DB_HOST` vacío la app funciona sin base de datos (`ADMIN_EMAILS` y `DEV_USERS`).

## Modelo de negocio
- Módulos = sedes de RRHH (`rrhh-sur`, `rrhh-centro`), cada una con su carpeta de Drive (`modulos.id_carpeta_drive`).
- Cada módulo tiene VACANTES; cada vacante = carpeta en Drive `AAAA-MM Título` con `convocatoria.txt` y los CV (pdf, jpg, png, docx).
- Perfiles operativos (conductores, mecánicos, operarios) con CV informales. El puntaje lo calcula el SERVIDOR, no la IA.

## Seguridad (obligatorio)
- Toda ruta `/api` (salvo `/api/health` y `/api/auth/*`) usa `requireAuth` y valida el permiso por módulo en el servidor.
- Consultas SQL siempre con parámetros `?`.
- Nunca confíes en IDs de Drive del navegador: verifica que el archivo o carpeta sea descendiente de la carpeta raíz del módulo.
- Secretos solo en variables de entorno (solo `VITE_GOOGLE_CLIENT_ID` es público). Errores al cliente sin detalles internos.
- Registra con `appendLog` ver/subir/eliminar/analizar.

## Convenciones
- Permisos por módulo: `ver`, `subir`, `eliminar`, `analizar`; solo valen con `ver`. El rol `admin` tiene todo. `req.user.permissions[idModulo] = { ver, subir, eliminar, analizar }`.
- CV: máx. 15 MB c/u, no sobrescribir duplicados. Los CV contienen datos personales (Ley 29733, Perú).

## Diseño
- Estilo Windows 11, fuente Plus Jakarta Sans. Colores solo con `brand-*` y `sun-*` (variables CSS en `client/src/index.css`). Siempre variante `dark:`.
- Accesibilidad: botones reales, `aria-label` en iconos, foco visible, estados de carga y error claros.

## Estado actual
Hecho (Fase 1): login Google por dominio, sesión JWT, layout claro/oscuro, inicio con sedes RRHH, panel `/admin` (usuarios, permisos ver/subir/eliminar/analizar, sedes con carpeta de Drive, log), empaquetado cPanel.
Hecho (Fase 2): vacantes (carpeta en Drive + convocatoria.txt), subida de CV arrastrando varios (uno por petición, streaming a Drive), sincronizar, vista previa por id de postulante (verifica carpeta de la vacante) en server/routes/vacantes.js.
Hecho (Fase 3): requisitos extraidos por IA y confirmados por el reclutador (vacantes.requisitos_json), analisis de CV de a uno (services/ia.js con tool use forzado, services/scoring.js calcula el puntaje en el servidor, routes/analisis.js). No reanalizar si el archivo no cambio (drive_modified). Haiku 5.5 por defecto (ANTHROPIC_MODEL).
Hecho (Fase 4): dashboard de resultados en /m/:modulo/v/:vacante/resultados (GET /api/vacantes/:id/resultados): KPIs, ranking, matriz comparativa, JSON crudo, pestañas por recomendacion, exportar CSV (celdas neutralizadas contra formulas), ilegibles destacados y fuera del promedio.
Pendiente: pruebas y costos (Fase 5).
