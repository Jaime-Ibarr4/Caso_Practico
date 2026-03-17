<?php
// api/content.php - CRUD catálogo floral
require_once __DIR__ . '/../config/auth.php';
getCorsHeaders();
header('Content-Type: application/json; charset=utf-8');

requireLogin();
$action = $_GET['action'] ?? '';

switch ($action) {
    case 'list':    handleList();    break;
    case 'get':     handleGet();     break;
    case 'create':  requirePermission('contenido.escritura');   handleCreate();  break;
    case 'update':  requirePermission('contenido.escritura');   handleUpdate();  break;
    case 'delete':  requirePermission('contenido.eliminacion'); handleDelete();  break;
    default: jsonError('Acción no válida', 404);
}

function handleList(): void {
    $db = getDB();
    $categoria = $_GET['categoria'] ?? '';
    $search    = $_GET['search']    ?? '';

    $where = "WHERE 1=1";
    $params = [];
    if ($categoria) { $where .= " AND c.categoria = ?"; $params[] = $categoria; }
    if ($search)    { $where .= " AND (c.titulo LIKE ? OR c.descripcion LIKE ?)"; $params[] = "%$search%"; $params[] = "%$search%"; }

    $stmt = getDB()->prepare("
        SELECT c.*, u.nombre as autor
        FROM contenido c JOIN usuarios u ON c.creado_por = u.id
        $where
        ORDER BY c.created_at DESC
    ");
    $stmt->execute($params);
    jsonSuccess(['contenido' => $stmt->fetchAll()]);
}

function handleGet(): void {
    $id = (int)($_GET['id'] ?? 0);
    if (!$id) jsonError('ID requerido.');
    $db = getDB();
    $stmt = $db->prepare("SELECT c.*, u.nombre as autor FROM contenido c JOIN usuarios u ON c.creado_por = u.id WHERE c.id=?");
    $stmt->execute([$id]);
    $item = $stmt->fetch();
    if (!$item) jsonError('Contenido no encontrado.', 404);
    jsonSuccess(['item' => $item]);
}

function handleCreate(): void {
    $data       = getBody();
    $titulo     = trim($data['titulo']      ?? '');
    $descripcion= trim($data['descripcion'] ?? '');
    $precio     = (float)($data['precio']   ?? 0);
    $imagen_url = trim($data['imagen_url']  ?? '');
    $categoria  = trim($data['categoria']   ?? 'General');
    $temporada  = trim($data['temporada']   ?? '');

    if (!$titulo) jsonError('El título es requerido.');
    $db = getDB();
    $stmt = $db->prepare("INSERT INTO contenido (titulo, descripcion, precio, imagen_url, categoria, temporada, creado_por) VALUES (?,?,?,?,?,?,?)");
    $stmt->execute([$titulo, $descripcion, $precio, $imagen_url, $categoria, $temporada, $_SESSION['usuario_id']]);
    $id = $db->lastInsertId();
    logAuditoria('CREATE_CONTENT', 'contenido', $id, ['titulo' => $titulo]);
    jsonSuccess(['id' => $id], 'Contenido creado correctamente.');
}

function handleUpdate(): void {
    $data        = getBody();
    $id          = (int)($data['id']          ?? 0);
    $titulo      = trim($data['titulo']       ?? '');
    $descripcion = trim($data['descripcion']  ?? '');
    $precio      = (float)($data['precio']    ?? 0);
    $imagen_url  = trim($data['imagen_url']   ?? '');
    $categoria   = trim($data['categoria']    ?? 'General');
    $temporada   = trim($data['temporada']    ?? '');
    $disponible  = isset($data['disponible']) ? (int)$data['disponible'] : 1;

    if (!$id || !$titulo) jsonError('ID y título son requeridos.');
    $db = getDB();
    $stmt = $db->prepare("UPDATE contenido SET titulo=?,descripcion=?,precio=?,imagen_url=?,categoria=?,temporada=?,disponible=? WHERE id=?");
    $stmt->execute([$titulo, $descripcion, $precio, $imagen_url, $categoria, $temporada, $disponible, $id]);
    logAuditoria('UPDATE_CONTENT', 'contenido', $id, ['titulo' => $titulo]);
    jsonSuccess([], 'Contenido actualizado.');
}

function handleDelete(): void {
    $id = (int)(getBody()['id'] ?? $_GET['id'] ?? 0);
    if (!$id) jsonError('ID requerido.');
    $db = getDB();
    $db->prepare("DELETE FROM contenido WHERE id=?")->execute([$id]);
    logAuditoria('DELETE_CONTENT', 'contenido', $id);
    jsonSuccess([], 'Contenido eliminado.');
}
