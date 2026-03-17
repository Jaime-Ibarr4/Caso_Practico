<?php
// api/users.php - Gestión de usuarios (solo Administrador)
require_once __DIR__ . '/../config/auth.php';
getCorsHeaders();
header('Content-Type: application/json; charset=utf-8');

requireLogin();
$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'];

switch ($action) {
    case 'list':           requirePermission('usuarios.lectura');    handleList();          break;
    case 'get':            requirePermission('usuarios.lectura');    handleGet();           break;
    case 'update':         requirePermission('usuarios.escritura');  handleUpdate();        break;
    case 'delete':         requirePermission('usuarios.eliminacion');handleDelete();        break;
    case 'assign-role':    requirePermission('usuarios.escritura');  handleAssignRole();    break;
    case 'revoke-role':    requirePermission('usuarios.escritura');  handleRevokeRole();    break;
    case 'toggle-active':  requirePermission('usuarios.escritura');  handleToggleActive();  break;
    default: jsonError('Acción no válida', 404);
}

function handleList(): void {
    $db = getDB();
    $stmt = $db->query("
        SELECT u.id, u.nombre, u.email, u.activo, u.created_at,
               GROUP_CONCAT(r.nombre ORDER BY r.nombre SEPARATOR ', ') as roles
        FROM usuarios u
        LEFT JOIN usuario_roles ur ON u.id = ur.usuario_id
        LEFT JOIN roles r ON ur.rol_id = r.id
        GROUP BY u.id ORDER BY u.created_at DESC
    ");
    jsonSuccess(['usuarios' => $stmt->fetchAll()]);
}

function handleGet(): void {
    $id = (int)($_GET['id'] ?? 0);
    if (!$id) jsonError('ID requerido.');
    $db = getDB();
    $stmt = $db->prepare("SELECT id, nombre, email, activo, created_at FROM usuarios WHERE id = ?");
    $stmt->execute([$id]);
    $user = $stmt->fetch();
    if (!$user) jsonError('Usuario no encontrado.', 404);

    $stmt2 = $db->prepare("SELECT r.id, r.nombre FROM roles r JOIN usuario_roles ur ON r.id = ur.rol_id WHERE ur.usuario_id = ?");
    $stmt2->execute([$id]);
    $user['roles'] = $stmt2->fetchAll();
    jsonSuccess(['usuario' => $user]);
}

function handleUpdate(): void {
    $data   = getBody();
    $id     = (int)($data['id'] ?? 0);
    $nombre = trim($data['nombre'] ?? '');
    $email  = trim($data['email']  ?? '');
    if (!$id || !$nombre || !$email) jsonError('ID, nombre y email son requeridos.');
    $db = getDB();
    $stmt = $db->prepare("UPDATE usuarios SET nombre=?, email=? WHERE id=?");
    $stmt->execute([$nombre, $email, $id]);
    logAuditoria('UPDATE_USER', 'usuarios', $id, ['nombre' => $nombre, 'email' => $email]);
    jsonSuccess([], 'Usuario actualizado.');
}

function handleDelete(): void {
    $id = (int)(getBody()['id'] ?? $_GET['id'] ?? 0);
    if (!$id) jsonError('ID requerido.');
    if ($id === (int)$_SESSION['usuario_id']) jsonError('No puedes eliminar tu propia cuenta.');
    $db = getDB();
    $stmt = $db->prepare("DELETE FROM usuarios WHERE id = ?");
    $stmt->execute([$id]);
    logAuditoria('DELETE_USER', 'usuarios', $id);
    jsonSuccess([], 'Usuario eliminado.');
}

function handleAssignRole(): void {
    $data     = getBody();
    $userId   = (int)($data['usuario_id'] ?? 0);
    $rolId    = (int)($data['rol_id']     ?? 0);
    if (!$userId || !$rolId) jsonError('usuario_id y rol_id son requeridos.');
    $db = getDB();
    $stmt = $db->prepare("INSERT IGNORE INTO usuario_roles (usuario_id, rol_id) VALUES (?,?)");
    $stmt->execute([$userId, $rolId]);
    logAuditoria('ASSIGN_ROLE', 'usuario_roles', $userId, ['rol_id' => $rolId]);
    jsonSuccess([], 'Rol asignado correctamente.');
}

function handleRevokeRole(): void {
    $data   = getBody();
    $userId = (int)($data['usuario_id'] ?? 0);
    $rolId  = (int)($data['rol_id']     ?? 0);
    if (!$userId || !$rolId) jsonError('usuario_id y rol_id son requeridos.');
    $db = getDB();
    $stmt = $db->prepare("DELETE FROM usuario_roles WHERE usuario_id=? AND rol_id=?");
    $stmt->execute([$userId, $rolId]);
    logAuditoria('REVOKE_ROLE', 'usuario_roles', $userId, ['rol_id' => $rolId]);
    jsonSuccess([], 'Rol revocado correctamente.');
}

function handleToggleActive(): void {
    $id = (int)(getBody()['id'] ?? 0);
    if (!$id) jsonError('ID requerido.');
    $db = getDB();
    $stmt = $db->prepare("UPDATE usuarios SET activo = NOT activo WHERE id=?");
    $stmt->execute([$id]);
    logAuditoria('TOGGLE_ACTIVE', 'usuarios', $id);
    jsonSuccess([], 'Estado del usuario actualizado.');
}
