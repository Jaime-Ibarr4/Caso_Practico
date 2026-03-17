# 🌸 Florería Bloom - Sistema de Gestión RBAC

Este es un proyecto de práctica que implementa un sistema de **Control de Acceso Basado en Roles (RBAC)** completo para una florería, desarrollado con **PHP (PDO)**, **MySQL** y **Vanilla JavaScript**.

## 🚀 Requerimientos del Caso Práctico Cumplidos
1. **Gestión de Usuarios:** Registro, Login, Cambio de Contraseña y Recuperación por Token.
2. **Gestión de Roles:** Roles dinámicos con permisos específicos (Admin, Editor, Usuario Regular).
3. **Gestión de Permisos:** Lectura, Escritura y Eliminación asignables a cualquier rol.
4. **Control de Acceso:** Historial de accesos y auditoría detallada de acciones.
5. **Dashboard Administrativo:** Interfaz completa para la gestión de usuarios, roles y logs.

## 🛠️ Tecnologías Utilizadas
- **Backend:** PHP 8, MySQL (PDO).
- **Frontend:** HTML5, CSS3 (Glassmorphism), JavaScript (Fetch API).
- **Seguridad:** BCrypt para contraseñas, RBAC para permisos, Auditoría de acciones.

## 📦 Instalación
1. Clona el repositorio.
2. Importa el archivo `sql/rbac_floreria.sql` en tu servidor MySQL.
3. Renombra `config/db.php.sample` a `config/db.php` y completa tus credenciales.
4. Servir mediante XAMPP u otro servidor Apache/PHP.

---
*Desarrollado para el Caso Práctico de Confidencialidad e Integridad de la Información.*
