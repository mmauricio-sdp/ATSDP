# Prompt por fases: ATS con IA reutilizando DocuLink

**Cómo usarlo**
1. Abre en VS Code los dos proyectos: `doculink/` (origen, solo lectura) y `ats/` (nuevo, vacío).
2. Usa el chat del agente (Copilot Agent o Claude Code) en el workspace con ambos.
3. Pega primero el **PROMPT MAESTRO** (una sola vez). Luego pega **una fase a la vez**, prueba, haz commit y sigue.
4. Decisión recomendada: **NO modifiques DocuLink**. Copia su base al proyecto nuevo (app, BD y carpeta raíz de Drive separadas). Así no arriesgas producción.

---

## PROMPT MAESTRO (pegar una vez)

```
Voy a crear un ATS (reclutamiento con IA) en la carpeta ats/, reutilizando lo que ya existe en
doculink/ (solo lectura: NO lo modifiques). Responde y comenta en español.

REGLA DE AHORRO DE TOKENS
- No explores todo el repo. Lee solo los archivos que necesites de doculink/ (server/services/db.js,
  store.js, drive.js, routes de auth/drive/admin, middleware requireAuth, .env.example,
  database/doculink.sql, client: login, layout, admin, explorador).
- Copia y adapta código existente en vez de reescribirlo. No generes explicaciones largas.
- Antes de escribir código en cada fase, dime en 3 líneas qué archivos tocarás. Al terminar, resume
  en 5 líneas qué cambió y qué debo probar. Espera mi OK.

STACK Y RESTRICCIONES (idénticos a DocuLink)
- Monorepo client/ (React + Vite + TS + Tailwind v3 + React Router + TanStack Query + lucide-react)
  y server/ (Express, Node 20, CommonJS). Hosting cPanel con Setup Node.js App (Passenger).
- Sin WebSockets, sin procesos en segundo plano, sin guardar archivos en disco (streaming).
- MySQL con mysql2/promise, consultas siempre con `?`. Drive con @googleapis/drive + OAuth con
  refresh token (sin cuenta de servicio). Con DB_HOST vacío la app funciona con ADMIN_EMAILS/DEV_USERS.
- Mismas variables de entorno que DocuLink (GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET,
  GOOGLE_REFRESH_TOKEN, VITE_GOOGLE_CLIENT_ID, JWT/cookie, ADMIN_EMAILS, DB_*, dominio permitido),
  más ANTHROPIC_API_KEY y ANTHROPIC_MODEL. Usa una BASE DE DATOS NUEVA (ats) y una carpeta raíz
  de Drive nueva. Crea .env.example sin secretos.
- Seguridad: toda ruta /api (salvo /api/health y /api/auth/*) con requireAuth y permiso por módulo
  validado en servidor. Nunca confiar en IDs de Drive del navegador: verificar que el archivo o
  carpeta sea descendiente de la carpeta raíz del módulo. Errores sin detalles internos.
  Registrar con appendLog ver/subir/eliminar/analizar.
- Diseño: mismo estilo y tema claro/oscuro de DocuLink (brand-*, sun-*, variante dark:).

MODELO DE NEGOCIO
- Módulos = sedes de RRHH (ej. "RRHH Sur", "RRHH Centro"), igual que los módulos de DocuLink, con
  su carpeta de Drive en modulos.id_carpeta_drive y permisos ver/subir/eliminar (+ analizar).
- Dentro de cada módulo hay VACANTES. Cada vacante = una carpeta en Drive:
  Módulo > "AAAA-MM Título de la vacante" > convocatoria.txt + los CV (PDF, foto jpg/png, docx).
- Perfiles evaluados: sobre todo operativos (conductores, mecánicos, operarios) con CV informales,
  fotos de hojas impresas, mala ortografía.

ENTENDIDO: responde solo "Listo" y espera la Fase 0.
```

---

## FASE 0: Reconocimiento y plan (sin código)

```
FASE 0. Sin escribir código todavía.
1) Lee solo los archivos listados en la regla de ahorro de doculink/ y entrega un "mapa de
   reutilización" en tabla: archivo de doculink -> se copia igual / se copia y adapta / no se usa.
2) Lista las dependencias de package.json (client y server) y confirma qué agregar:
   @anthropic-ai/sdk y busboy (si no está).
3) Indica el cambio de alcance de Drive: DocuLink usa drive.readonly. El ATS debe SUBIR
   convocatoria.txt y CV a Drive; propón el alcance mínimo (drive.file o drive), qué hay que cambiar
   en el script drive-auth y cómo regenerar el refresh token.
4) Propón el esquema SQL de ats/database/ats.sql (ver ESQUEMA abajo) y señala cualquier problema.
No generes nada más. Espera mi OK.

ESQUEMA
- Igual que DocuLink: usuarios, modulos, permisos (agrega permisos.puede_analizar), log.
  Datos iniciales: módulos 'rrhh-sur' y 'rrhh-centro'; admin = mi correo.
- vacantes(id, id_modulo FK, titulo, descripcion_txt MEDIUMTEXT, requisitos_json JSON,
  id_carpeta_drive, estado ENUM('borrador','abierta','cerrada'), creado_por, creado_en)
- postulantes(id, id_vacante FK, drive_file_id, nombre_archivo, mime, drive_modified,
  estado ENUM('pendiente','analizado','ilegible','error'), creado_en,
  UNIQUE(id_vacante, drive_file_id))
- analisis(id, id_postulante FK UNIQUE, resultado_json JSON, puntaje TINYINT,
  recomendacion ENUM('RECOMENDADA','EN_RESERVA','DESCARTADA','REVISAR_MANUAL'),
  documento_ilegible TINYINT(1), modelo VARCHAR(60), tokens_in INT, tokens_out INT, creado_en)
```

---

## FASE 1: Base del proyecto (login, BD, permisos, módulos)

```
FASE 1. Crea ats/ con la estructura monorepo copiando de doculink/ lo mapeado en la Fase 0:
login Google por dominio, sesión JWT en cookie httpOnly, requireAuth, db.js, store.js, layout,
tema claro/oscuro, panel /admin (usuarios, permisos, áreas con carpeta Drive, log) y el script
de empaquetado para cPanel. Cambia marca y textos a "ATS" / RRHH.
- Crea database/ats.sql (aprobado en Fase 0) y .env.example.
- La pantalla de inicio lista los módulos RRHH a los que el usuario tiene acceso (Sur, Centro).
- Deja .github/copilot-instructions.md adaptado (misma estructura que el de DocuLink, pero con el
  dominio ATS y las reglas de la sección SEGURIDAD de arriba).
Criterio de aceptación: puedo iniciar sesión, ver solo mis módulos y administrar permisos.
```

---

## FASE 2: Vacantes y archivos en Drive

```
FASE 2. Vacantes + Drive (reutiliza server/services/drive.js de DocuLink).
Backend:
- GET /api/modulos/:id/vacantes, POST /api/modulos/:id/vacantes (crea fila + carpeta
  "AAAA-MM Título" dentro de modulos.id_carpeta_drive + sube convocatoria.txt con el texto),
  PATCH estado (abierta/cerrada). Exige permisos[modulo].subir.
- POST /api/vacantes/:id/cvs: subida por streaming (busboy) a la carpeta de la vacante; acepta
  pdf, jpg, png, docx; máx. 15 MB c/u; sanitiza el nombre; rechaza duplicados; inserta en postulantes.
- POST /api/vacantes/:id/sincronizar: lista la carpeta en Drive y registra en postulantes los
  archivos nuevos (por si el reclutador los suelta directo en Drive).
- GET /api/drive/file/:id para vista previa (reutilizar el de DocuLink con verificación de módulo).
Frontend:
- Página del módulo: lista de vacantes (estado, nº de CV) + botón "Nueva vacante" (título + texto del
  anuncio pegado en un textarea).
- Página de vacante: zona de arrastrar CVs, lista de postulantes con vista previa y botón Sincronizar.
Criterio: crear vacante, subir 3 CV y verlos listados y previsualizables.
```

---

## FASE 3: Extracción de requisitos + análisis con Claude API

```
FASE 3. IA con @anthropic-ai/sdk. Clave solo en ANTHROPIC_API_KEY (servidor). Modelo por
ANTHROPIC_MODEL (por defecto claude-haiku-5-5; barato y suficiente).

A) Requisitos (1 llamada por vacante, se guarda en vacantes.requisitos_json):
POST /api/vacantes/:id/requisitos/extraer lee descripcion_txt y devuelve JSON:
{ requisitos:[{ id:"req_1", nombre, peso (suman 100), excluyente:boolean,
categoria:"experiencia|habilidades|educacion|idiomas" }], keywords_clave:[...] }.
Muéstralo en pantalla EDITABLE (pesos, excluyentes) y guarda solo cuando yo confirme.

B) Análisis de CV (1 llamada por postulante, nunca varios CV en la misma llamada):
POST /api/postulantes/:id/analizar
- Descarga el archivo de Drive en memoria y envíalo a Claude como bloque "document" (PDF) o
  "image" (jpg/png) en base64; docx: extrae el texto con mammoth y envíalo como texto.
- Fuerza salida estructurada con tool use (tool_choice a una sola herramienta "registrar_evaluacion"
  con JSON schema). Nada de pedir JSON en texto libre.
- Cache de prompt: pon el system prompt y los requisitos de la vacante en bloques con cache_control.
- max_tokens 2000. NO reanalizar si ya existe analisis para ese drive_file_id + drive_modified.
- Guarda resultado_json, tokens_in/out y modelo en analisis. Registra appendLog('ANALIZAR').
- Maneja errores de la API (429/5xx: 1 reintento con espera; luego estado 'error' sin romper el lote).
- El cliente analiza en cola de a UNO con barra de progreso (nada en segundo plano: cPanel corta
  peticiones largas).

SYSTEM PROMPT (úsalo tal cual):
"Eres un reclutador experto en perfiles operativos (conductores, mecánicos, operarios). Los
candidatos suelen enviar CV informales, fotos de hojas impresas, documentos con errores
ortográficos o sin formato. NO penalices diseño, redacción ni ortografía. Extrae la información real:
experiencia laboral (años y rubros), licencias de conducir (categoría y vigencia), vehículos o
maquinaria operada y certificaciones técnicas. Evalúa únicamente si cumple los requisitos de la
vacante, usando SOLO evidencia presente en el documento; si algo no aparece, marca
'sin_evidencia' y no lo inventes. Si el documento es ilegible (foto oscura, cortada, borrosa, sin
experiencia ni teléfono visibles) marca documento_ilegible=true y explica el motivo; no lo evalúes.
Sé conciso: cada 'detalle' máximo 12 palabras."

SCHEMA de la herramienta registrar_evaluacion:
{ documento_ilegible:boolean, motivo_ilegible:string|null,
  candidato:{ nombre, telefono, email, ubicacion, rol_actual, experiencia_total_anios:number },
  licencias:[{ categoria, vigencia }], vehiculos_maquinaria:[string], certificaciones:[string],
  requisitos:[{ id, estado:"cumple|parcial|no_cumple|sin_evidencia", detalle, evidencia }],
  keywords_encontradas:[string], keywords_faltantes:[string],
  resumen:string, pros:[string], contras:[string],
  preguntas_entrevista:[{ tema, pregunta }] }

C) Puntaje calculado en el SERVIDOR, no por la IA:
- cumple=100, parcial=50, no_cumple=0, sin_evidencia=0, ponderado por el peso de cada requisito.
  Desglose por categoría = promedio ponderado de sus requisitos.
- Recomendación: >=75 RECOMENDADA, 50-74 EN_RESERVA, <50 DESCARTADA; si falla un requisito
  excluyente, marca la bandera roja pero NO descartes automáticamente (decide el reclutador);
  si documento_ilegible -> REVISAR_MANUAL (nunca se descarta).
- Para ilegibles, deja el botón "Pedir nueva foto" que prepara un correo (mailto) al postulante
  si hay email visible.
Criterio: analizar 3 CV (1 PDF, 1 foto, 1 docx) y ver el JSON guardado con su puntaje.
```

---

## FASE 4: Dashboard (el HTML que te envié, hecho en React)

```
FASE 4. Convierte dashboard_ats_con_ia.html (adjunto en el workspace; si no está, pídemelo) en
componentes React + Tailwind v3 dentro de client/, alimentados por la API, no por datos fijos:
- GET /api/vacantes/:id/resultados devuelve { vacante, requisitos, candidatos[] ordenados por
  puntaje, resumen{ mejor, promedio, conteos, brechas_frecuentes }, meta{ modelo, tokens } }.
- Componentes: KPIs (mejor candidato, promedio del grupo, brechas frecuentes calculadas),
  tarjetas de ranking (barras de desglose, keywords encontradas/faltantes, pros/contras),
  matriz comparativa requisito x candidato, modal de preguntas de entrevista, pestaña "JSON
  crudo" con botón copiar.
- Cambios obligatorios frente al HTML: quitar Tailwind CDN y FontAwesome (usar lucide-react),
  quitar textos fijos (modelo, tokens, tiempos, presupuesto), escapar texto de la IA (nada de
  innerHTML con datos del CV), agregar etiqueta REVISAR_MANUAL para ilegibles, mostrar
  licencias y vehículos/maquinaria, y botón "Ver CV" (vista previa de Drive).
- Los candidatos ilegibles no cuentan en el promedio y salen destacados arriba con aviso.
- Botón "Analizar pendientes" (cola de a uno con progreso) y "Reanalizar" por candidato.
- Pestañas por estado (Todos/Recomendados/En reserva/Descartados) y exportar a CSV.
Criterio: tras analizar los CV de una vacante, el dashboard se ve como el HTML de referencia
con datos reales.
```

---

## FASE 5: Pruebas, costos y despliegue

```
FASE 5.
1) Pruebas manuales documentadas en docs/PRUEBAS.md: sin permiso, dominio externo, ID de archivo
   de otra vacante/módulo (403), CV de 15+ MB, formato no permitido, duplicado, foto ilegible
   (debe dar REVISAR_MANUAL), CV sin experiencia, doble clic en Analizar (no debe cobrar dos veces),
   clave de Anthropic inválida, sesión vencida.
2) Control de costos: registra tokens por análisis y muestra en el panel admin el total
   acumulado y un estimado en USD (precios en una constante editable). Límite configurable de
   CV por vacante (por defecto 50).
3) Datos personales: texto en la vacante/panel recordando que los CV contienen datos personales
   (Ley 29733 en Perú); botón para eliminar un postulante (archivo a la papelera de Drive +
   filas de BD) y nota de retención.
4) Guía de despliegue cPanel (README): crear BD y usuario, importar ats.sql, variables de entorno,
   regenerar refresh token con el alcance nuevo, build y package-cpanel, reinicio de la app.
```

---

## Notas rápidas

- **Costo con 5 USD:** con un modelo pequeño (Haiku) un CV de 1-2 páginas suele costar fracciones de centavo; el cache y "no reanalizar" evitan gastos repetidos. Confirma precios actuales en la consola de Anthropic.
- **Por qué análisis de a uno:** cPanel/Passenger corta peticiones largas y no hay procesos en segundo plano.
- **Por qué el puntaje lo calcula el servidor:** la IA solo extrae evidencia por requisito; así el ranking es consistente, auditable y barato.
- **Alcance de Drive:** hoy DocuLink usa solo lectura. Para el ATS hay que regenerar el refresh token con permiso de escritura (Fase 0 lo detalla).
