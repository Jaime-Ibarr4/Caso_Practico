<?php
// api/roles.php - CRUD de roles y asignación de permisos
require_once __DIR__ . '/../config/auth.php';
getCorsHeaders();
header('Content-Type: application/json; charset=utf-8');

requireLogin();
$action = $_GET['action'] ?? '';

switch ($action) {
    case 'list':               handleListRoles();      break;
    case 'list-permisos':      handleListPermisos();   break;
    case 'get':                requirePermission('roles.lectura');     handleGetRol();         break;
    case 'create':             requirePermission('roles.escritura');   handleCreateRol();      break;
    case 'update':             requirePermission('roles.escritura');   handleUpdateRol();      break;
    case 'delete':             requirePermission('roles.eliminacion'); handleDeleteRol();      break;
    case 'set-permisos':       requirePermission('roles.escritura');   handleSetPermisos();    break;
    default: jsonError('Acción no válida', 404);
}

function handleListRoles(): void {
    $db = getDB();
    $stmt = $db->query("
        SELECT r.id, r.nombre, r.descripcion,
               GROUP_CONCAT(p.nombre ORDER BY p.nombre SEPARATOR ', ') as permisos,
               COUNT(p.id) as total_permisos
        FROM roles r
        LEFT JOIN rol_permisos rp ON r.id = rp.rol_id
        LEFT JOIN permisos p ON rp.permiso_id = p.id
        GROUP BY r.id ORDER BY r.id
    ");
    jsonSuccess(['roles' => $stmt->fetchAll()]);
}

function handleListPermisos(): void {
    $db = getDB();
    $stmt = $db->query("SELECT * FROM permisos ORDER BY area, accion");
    jsonSuccess(['permisos' => $stmt->fetchAll()]);
}

function handleGetRol(): void {
    $id = (int)($_GET['id'] ?? 0);
    if (!$id) jsonError('ID requerido.');
    $db = getDB();
    $stmt = $db->prepare("SELECT * FROM roles WHERE id=?");
    $stmt->execute([$id]);
    $rol = $stmt->fetch();
    if (!$rol) jsonError('Rol no encontrado.', 404);

    $stmt2 = $db->prepare("SELECT permiso_id FROM rol_permisos WHERE rol_id=?");
    $stmt2->execute([$id]);
    $rol['permiso_ids'] = $stmt2->fetchAll(PDO::FETCH_COLUMN);
    jsonSuccess(['rol' => $rol]);
}

function handleCreateRol(): void {
    $data       = getBody();
    $nombre     = trim($data['nombre']      ?? '');
    $descripcion= trim($data['descripcion'] ?? '');
    if (!$nombre) jsonError('El nombre del rol es requerido.');

    $db = getDB();
    $stmt = $db->prepare("INSERT INTO roles (nombre, descripcion) VALUES (?,?)");
    $stmt->execute([$nombre, $descripcion]);
    $id = $db->lastInsertId();

    if (!empty($data['permiso_ids']) && is_array($data['permiso_ids'])) {
        $ins = $db->prepare("INSERT IGNORE INTO rol_permisos (rol_id, permiso_id) VALUES (?,?)");
        foreach ($data['permiso_ids'] as $pid) {
            $ins->execute([$id, (int)$pid]);
        }
    }
    logAuditoria('CREATE_ROL', 'roles', $id, ['nombre' => $nombre]);
    jsonSuccess(['rol_id' => $id], 'Rol creado correctamente.');
}

function handleUpdateRol(): void {
    $data        = getBody();
    $id          = (int)($data['id']          ?? 0);
    $nombre      = trim($data['nombre']       ?? '');
    $descripcion = trim($data['descripcion']  ?? '');
    if (!$id || !$nombre) jsonError('ID y nombre son requeridos.');

    $db = getDB();
    $stmt = $db->prepare("UPDATE roles SET nombre=?, descripcion=? WHERE id=?");
    $stmt->execute([$nombre, $descripcion, $id]);
    logAuditoria('UPDATE_ROL', 'roles', $id, ['nombre' => $nombre]);
    jsonSuccess([], 'Rol actualizado.');
}

function handleDeleteRol(): void {
    $id = (int)(getBody()['id'] ?? $_GET['id'] ?? 0);
    if (!$id) jsonError('ID requerido.');
    if (in_array($id, [1,2,3])) jsonError('No se pueden eliminar los roles predeterminados del sistema.');
    $db = getDB();
    $db->prepare("DELETE FROM roles WHERE id=?")->execute([$id]);
    logAuditoria('DELETE_ROL', 'roles', $id);
    jsonSuccess([], 'Rol eliminado.');
}

function handleSetPermisos(): void {
    $data       = getBody();
    $rolId      = (int)($data['rol_id']      ?? 0);
    $permisoIds = $data['permiso_ids'] ?? [];
    if (!$rolId) jsonError('rol_id es requerido.');

    $db = getDB();
    $db->prepare("DELETE FROM rol_permisos WHERE rol_id=?")->execute([$rolId]);
    if (!empty($permisoIds)) {
        $ins = $db->prepare("INSERT IGNORE INTO rol_permisos (rol_id, permiso_id) VALUES (?,?)");
        foreach ($permisoIds as $pid) {
            $ins->execute([$rolId, (int)$pid]);
        }
    }
    logAuditoria('SET_PERMISOS', 'rol_permisos', $rolId, ['permiso_ids' => $permisoIds]);
    jsonSuccess([], 'Permisos actualizados.');
}
