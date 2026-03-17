<?php
// api/audit.php - Historial de acceso y log de auditoría (solo Administrador)
require_once __DIR__ . '/../config/auth.php';
getCorsHeaders();
header('Content-Type: application/json; charset=utf-8');

requireLogin();
requirePermission('auditoria.lectura');

$action = $_GET['action'] ?? '';

switch ($action) {
    case 'access-logs': handleAccessLogs(); break;
    case 'actions':     handleActions();    break;
    case 'stats':       handleStats();      break;
    default: jsonError('Acción no válida', 404);
}

function handleAccessLogs(): void {
    $db    = getDB();
    $limit = min((int)($_GET['limit'] ?? 50), 200);
    $page  = max((int)($_GET['page']  ?? 1), 1);
    $offset = ($page - 1) * $limit;

    $stmt = $db->prepare("
        SELECT h.id, u.nombre, u.email, h.ip, h.user_agent,
               h.exito, h.timestamp
        FROM historial_acceso h
        JOIN usuarios u ON h.usuario_id = u.id
        ORDER BY h.timestamp DESC
        LIMIT ? OFFSET ?
    ");
    $stmt->execute([$limit, $offset]);

    $total = $db->query("SELECT COUNT(*) FROM historial_acceso")->fetchColumn();
    jsonSuccess([
        'logs'  => $stmt->fetchAll(),
        'total' => (int)$total,
        'page'  => $page,
        'limit' => $limit,
    ]);
}

function handleActions(): void {
    $db    = getDB();
    $limit = min((int)($_GET['limit'] ?? 50), 200);
    $page  = max((int)($_GET['page']  ?? 1), 1);
    $offset = ($page - 1) * $limit;

    $stmt = $db->prepare("
        SELECT a.id, u.nombre, u.email, a.accion,
               a.tabla_afectada, a.registro_id, a.detalle_json, a.ip, a.timestamp
        FROM auditoria a
        LEFT JOIN usuarios u ON a.usuario_id = u.id
        ORDER BY a.timestamp DESC
        LIMIT ? OFFSET ?
    ");
    $stmt->execute([$limit, $offset]);

    $total = $db->query("SELECT COUNT(*) FROM auditoria")->fetchColumn();
    jsonSuccess([
        'logs'  => $stmt->fetchAll(),
        'total' => (int)$total,
        'page'  => $page,
        'limit' => $limit,
    ]);
}

function handleStats(): void {
    $db = getDB();
    $totalUsuarios = $db->query("SELECT COUNT(*) FROM usuarios")->fetchColumn();
    $totalContenido = $db->query("SELECT COUNT(*) FROM contenido")->fetchColumn();
    $totalAccesos = $db->query("SELECT COUNT(*) FROM historial_acceso WHERE DATE(timestamp) = CURDATE()")->fetchColumn();
    $totalAuditoria = $db->query("SELECT COUNT(*) FROM auditoria")->fetchColumn();

    $accionesPorTipo = $db->query("
        SELECT accion, COUNT(*) as total FROM auditoria GROUP BY accion ORDER BY total DESC LIMIT 10
    ")->fetchAll();

    jsonSuccess([
        'stats' => [
            'total_usuarios'   => (int)$totalUsuarios,
            'total_contenido'  => (int)$totalContenido,
            'accesos_hoy'      => (int)$totalAccesos,
            'total_auditoria'  => (int)$totalAuditoria,
            'acciones_por_tipo'=> $accionesPorTipo,
        ]
    ]);
}
