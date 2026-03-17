-- ============================================================
-- RBAC Florería - Script de Base de Datos
-- Caso Práctico: Gestión de Roles y Permisos de Usuario
-- ============================================================
CREATE DATABASE IF NOT EXISTS rbac_floreria CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE rbac_floreria;

-- -----------------------------------------------
-- Tabla: roles
-- -----------------------------------------------
CREATE TABLE IF NOT EXISTS roles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(50) NOT NULL UNIQUE,
    descripcion VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- -----------------------------------------------
-- Tabla: permisos
-- -----------------------------------------------
CREATE TABLE IF NOT EXISTS permisos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL UNIQUE,
    descripcion VARCHAR(255),
    area ENUM('usuarios','contenido','roles','auditoria','configuracion') NOT NULL,
    accion ENUM('lectura','escritura','eliminacion') NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- -----------------------------------------------
-- Tabla: usuarios
-- -----------------------------------------------
CREATE TABLE IF NOT EXISTS usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    activo TINYINT(1) DEFAULT 1,
    token_recuperacion VARCHAR(64) DEFAULT NULL,
    token_expira DATETIME DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- -----------------------------------------------
-- Tabla: rol_permisos (relación roles ↔ permisos)
-- -----------------------------------------------
CREATE TABLE IF NOT EXISTS rol_permisos (
    rol_id INT NOT NULL,
    permiso_id INT NOT NULL,
    PRIMARY KEY (rol_id, permiso_id),
    FOREIGN KEY (rol_id) REFERENCES roles(id) ON DELETE CASCADE,
    FOREIGN KEY (permiso_id) REFERENCES permisos(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- -----------------------------------------------
-- Tabla: usuario_roles (relación usuarios ↔ roles)
-- -----------------------------------------------
CREATE TABLE IF NOT EXISTS usuario_roles (
    usuario_id INT NOT NULL,
    rol_id INT NOT NULL,
    asignado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (usuario_id, rol_id),
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
    FOREIGN KEY (rol_id) REFERENCES roles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- -----------------------------------------------
-- Tabla: contenido (catálogo floral)
-- -----------------------------------------------
CREATE TABLE IF NOT EXISTS contenido (
    id INT AUTO_INCREMENT PRIMARY KEY,
    titulo VARCHAR(150) NOT NULL,
    descripcion TEXT,
    precio DECIMAL(10,2) DEFAULT 0.00,
    imagen_url VARCHAR(500),
    categoria VARCHAR(100) DEFAULT 'General',
    temporada VARCHAR(50),
    disponible TINYINT(1) DEFAULT 1,
    creado_por INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (creado_por) REFERENCES usuarios(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- -----------------------------------------------
-- Tabla: historial_acceso (logins)
-- -----------------------------------------------
CREATE TABLE IF NOT EXISTS historial_acceso (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT NOT NULL,
    ip VARCHAR(45),
    user_agent TEXT,
    exito TINYINT(1) DEFAULT 1,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- -----------------------------------------------
-- Tabla: auditoria (log de acciones)
-- -----------------------------------------------
CREATE TABLE IF NOT EXISTS auditoria (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT,
    accion VARCHAR(100) NOT NULL,
    tabla_afectada VARCHAR(50),
    registro_id INT DEFAULT NULL,
    detalle_json TEXT,
    ip VARCHAR(45),
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- ============================================================
-- SEED DATA - Roles predeterminados
-- ============================================================
INSERT INTO roles (nombre, descripcion) VALUES
('Administrador', 'Acceso completo a todas las funcionalidades del sistema'),
('Editor', 'Puede crear, editar y eliminar contenido del catálogo'),
('Usuario Regular', 'Solo puede ver y consumir el contenido del catálogo');

-- ============================================================
-- SEED DATA - Permisos
-- ============================================================
INSERT INTO permisos (nombre, descripcion, area, accion) VALUES
-- Usuarios
('usuarios.lectura',      'Ver lista de usuarios registrados',                 'usuarios',   'lectura'),
('usuarios.escritura',    'Crear y editar usuarios',                           'usuarios',   'escritura'),
('usuarios.eliminacion',  'Eliminar usuarios del sistema',                     'usuarios',   'eliminacion'),
-- Contenido
('contenido.lectura',     'Ver catálogo de flores y productos',                'contenido',  'lectura'),
('contenido.escritura',   'Crear y editar artículos del catálogo',             'contenido',  'escritura'),
('contenido.eliminacion', 'Eliminar artículos del catálogo',                   'contenido',  'eliminacion'),
-- Roles
('roles.lectura',         'Ver roles y permisos del sistema',                  'roles',      'lectura'),
('roles.escritura',       'Crear y modificar roles y sus permisos',            'roles',      'escritura'),
('roles.eliminacion',     'Eliminar roles del sistema',                        'roles',      'eliminacion'),
-- Auditoría
('auditoria.lectura',     'Consultar historial de acceso y log de auditoría',  'auditoria',  'lectura');

-- ============================================================
-- SEED DATA - Asignación permisos a roles
-- ============================================================
-- Administrador: todos los permisos
INSERT INTO rol_permisos (rol_id, permiso_id)
SELECT 1, id FROM permisos;

-- Editor: lectura+escritura+eliminacion de contenido
INSERT INTO rol_permisos (rol_id, permiso_id)
SELECT 2, id FROM permisos WHERE nombre IN ('contenido.lectura','contenido.escritura','contenido.eliminacion');

-- Usuario Regular: solo lectura de contenido
INSERT INTO rol_permisos (rol_id, permiso_id)
SELECT 3, id FROM permisos WHERE nombre = 'contenido.lectura';

-- ============================================================
-- SEED DATA - Usuario admin inicial
-- Password: Admin1234! (hash bcrypt)
-- ============================================================
INSERT INTO usuarios (nombre, email, password_hash) VALUES
('Administrador', 'admin@floreria.com', '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi');

-- Asignar rol de Administrador al admin inicial
INSERT INTO usuario_roles (usuario_id, rol_id) VALUES (1, 1);

-- ============================================================
-- SEED DATA - Contenido del catálogo floral
-- ============================================================
INSERT INTO contenido (titulo, descripcion, precio, categoria, temporada, creado_por) VALUES
('Rosa Roja Clásica',      'Símbolo eterno del amor. Rosas rojas de tallo largo cuidadosamente seleccionadas.', 45.00, 'Rosas', 'Todo el año', 1),+
('Girasol Alegre',         'Radiantes girasoles que iluminan cualquier espacio con su color vibrante.',           35.00, 'Flores de Campo', 'Verano', 1),
('Orquídea Exótica',       'Elegantes orquídeas de colores únicos, perfectas para decoración de interiores.',    120.00, 'Orquídeas', 'Todo el año', 1),
('Tulipán Primaveral',     'Tulipanes de múltiples colores que anuncian la llegada de la primavera.',              50.00, 'Tulipanes', 'Primavera', 1),
('Lirio Blanco Pureza',    'Lirios blancos de aroma delicado, perfectos para bodas y eventos especiales.',        65.00, 'Lirios', 'Primavera-Verano', 1),
('Lavanda Aromática',      'Ramilletes de lavanda fresca con el perfume más relajante de la naturaleza.',         30.00, 'Aromáticas', 'Verano', 1),
('Bouquet Romántico',      'Arreglo especial con rosas, lirios y fillers exclusivo para ocasiones especiales.',  150.00, 'Arreglos', 'Todo el año', 1),
('Margarita Silvestre',    'Margaritas frescas y naturales que evocan la alegría de los campos.',                  25.00, 'Flores de Campo', 'Primavera', 1),
('Crisantemo Imperial',    'Crisantemos de gran tamaño en colores amarillo, blanco y morado.',                    40.00, 'Crisantemos', 'Otoño', 1),
('Peonia Romántica',       'Peonías de pétalos abundantes en tonos rosados y blancos, de fragancia dulce.',       85.00, 'Peonías', 'Primavera', 1);