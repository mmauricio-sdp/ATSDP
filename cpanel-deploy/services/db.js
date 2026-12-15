// Conexión a MySQL/MariaDB (la base de datos que incluye cPanel). Se crea al primer uso.
let pool;

const dbConfigured = () => Boolean(process.env.DB_HOST && process.env.DB_NAME && process.env.DB_USER);

function getPool() {
  if (pool) return pool;
  const mysql = require('mysql2/promise');
  pool = mysql.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME,
    charset: 'utf8mb4',
    dateStrings: true, // fechas como texto, sin conversiones de zona horaria
    waitForConnections: true,
    connectionLimit: 5, // hosting compartido: pocas conexiones
    connectTimeout: 8000,
  });
  return pool;
}

module.exports = { dbConfigured, getPool };
