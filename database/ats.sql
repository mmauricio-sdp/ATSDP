-- ATS (reclutamiento con IA): tablas y datos iniciales (MySQL 5.7+/8 o MariaDB).
-- Cómo usarlo: cPanel > "Bases de datos MySQL" (crear base y usuario, con TODOS los privilegios)
-- y luego cPanel > phpMyAdmin > elegir la base > pestaña "Importar" > este archivo.
-- No incluye CREATE DATABASE ni USE: en hosting compartido la base ya la creas tú en cPanel.

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS usuarios (
  email      VARCHAR(190) NOT NULL,
  nombre     VARCHAR(120) NOT NULL DEFAULT '',
  rol        ENUM('admin','user') NOT NULL DEFAULT 'user',
  activo     TINYINT(1) NOT NULL DEFAULT 1,
  creado_en  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS modulos (
  id_modulo         VARCHAR(60)  NOT NULL,
  nombre            VARCHAR(120) NOT NULL,
  icono             VARCHAR(40)  NOT NULL DEFAULT 'folder',
  id_carpeta_drive  VARCHAR(120) NULL,
  orden             INT NOT NULL DEFAULT 0,
  activo            TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (id_modulo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS permisos (
  email           VARCHAR(190) NOT NULL,
  id_modulo       VARCHAR(60)  NOT NULL,
  puede_ver       TINYINT(1) NOT NULL DEFAULT 1,
  puede_subir     TINYINT(1) NOT NULL DEFAULT 0,
  puede_eliminar  TINYINT(1) NOT NULL DEFAULT 0,
  puede_analizar  TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (email, id_modulo),
  CONSTRAINT fk_permisos_usuario FOREIGN KEY (email) REFERENCES usuarios (email) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_permisos_modulo  FOREIGN KEY (id_modulo) REFERENCES modulos (id_modulo) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS log (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  fecha_hora  DATETIME NOT NULL,
  email       VARCHAR(190) NOT NULL,
  accion      VARCHAR(20)  NOT NULL,
  ruta        VARCHAR(255) NOT NULL DEFAULT '',
  archivo     VARCHAR(255) NOT NULL DEFAULT '',
  PRIMARY KEY (id),
  KEY idx_log_fecha (fecha_hora),
  KEY idx_log_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS vacantes (
  id                INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_modulo         VARCHAR(60)  NOT NULL,
  titulo            VARCHAR(160) NOT NULL,
  descripcion_txt   MEDIUMTEXT   NOT NULL,
  requisitos_json   JSON NULL,
  id_carpeta_drive  VARCHAR(100) NULL,
  estado            ENUM('borrador','abierta','cerrada') NOT NULL DEFAULT 'borrador',
  creado_por        VARCHAR(190) NOT NULL,
  creado_en         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_vacantes_modulo (id_modulo, estado),
  CONSTRAINT fk_vacantes_modulo FOREIGN KEY (id_modulo) REFERENCES modulos (id_modulo) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS postulantes (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_vacante      INT UNSIGNED NOT NULL,
  drive_file_id   VARCHAR(100) NOT NULL,
  nombre_archivo  VARCHAR(255) NOT NULL,
  mime            VARCHAR(100) NOT NULL,
  drive_modified  VARCHAR(40)  NULL,
  estado          ENUM('pendiente','analizado','ilegible','error') NOT NULL DEFAULT 'pendiente',
  creado_en       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_postulantes_archivo (id_vacante, drive_file_id),
  CONSTRAINT fk_postulantes_vacante FOREIGN KEY (id_vacante) REFERENCES vacantes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS analisis (
  id                  INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_postulante       INT UNSIGNED NOT NULL,
  resultado_json      JSON NOT NULL,
  puntaje             TINYINT UNSIGNED NULL,
  recomendacion       ENUM('RECOMENDADA','EN_RESERVA','DESCARTADA','REVISAR_MANUAL') NOT NULL,
  documento_ilegible  TINYINT(1) NOT NULL DEFAULT 0,
  drive_modified      VARCHAR(40)  NULL,
  modelo              VARCHAR(60)  NOT NULL,
  tokens_in           INT UNSIGNED NOT NULL DEFAULT 0,
  tokens_out          INT UNSIGNED NOT NULL DEFAULT 0,
  analizado_por       VARCHAR(190) NOT NULL,
  creado_en           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_analisis_postulante (id_postulante),
  CONSTRAINT fk_analisis_postulante FOREIGN KEY (id_postulante) REFERENCES postulantes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Datos iniciales ----------
INSERT IGNORE INTO modulos (id_modulo, nombre, icono, orden) VALUES
  ('rrhh-sur',    'RRHH Sur',    'users', 1),
  ('rrhh-centro', 'RRHH Centro', 'users', 2);

INSERT IGNORE INTO usuarios (email, nombre, rol, activo) VALUES
  ('mmauricio@soldelpacifico.com.pe', 'Miguel Angel', 'admin', 1);

-- Ejemplo para agregar usuarios (quita los "--" y cambia el correo):
-- INSERT INTO usuarios (email, nombre, rol) VALUES ('reclutador@soldelpacifico.com.pe', 'Reclutador', 'user');
-- INSERT INTO permisos (email, id_modulo, puede_ver, puede_subir, puede_eliminar, puede_analizar) VALUES
--   ('reclutador@soldelpacifico.com.pe', 'rrhh-sur', 1, 1, 0, 1);
