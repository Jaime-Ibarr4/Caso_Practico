<?php
// config/auth.php - Funciones de sesión, verificación de permisos y auditoría
require_once __DIR__ . '/db.php';

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

// ── Helpers de sesión ─────────────────────────────────────────────────
function isLoggedIn(): bool {
    return !empty($_SESSION['usuario_id']);
}

function requireLogin(): void {
    if (!isLoggedIn()) {
        jsonError('No autenticado. Por favor inicia sesión.', 401);
    }
}

function currentUser(): array {
    return [
        'id'     => $_SESSION['usuario_id']  ?? null,
        'nombre' => $_SESSION['nombre']      ?? '',
        'email'  => $_SESSION['email']       ?? '',
    ];
}

// ── Verificación de permisos ──────────────────────────────────────────
/**
 * Devuelve true si el usuario en sesión tiene el permiso indicado.
 * El permiso puede ser un string ('contenido.escritura')
 * o una array de strings (cualquiera de ellos sirve).
 */
function hasPermission(string|array $permiso): bool {
    if (!isLoggedIn()) return false;
    $permisos = $_SESSION['permisos'] ?? [];
    if (is_array($permiso)) {
        foreach ($permiso as $p) {
            if (in_array($p, $permisos)) return true;
        }
        return false;
    }
    return in_array($permiso, $permisos);
}

function requirePermission(string|array $permiso): void {
    requireLogin();
    if (!hasPermission($permiso)) {
        jsonError('Acceso denegado. No tienes permisos suficientes.', 403);
    }
}

// ── Carga de permisos en sesión ───────────────────────────────────────
function loadUserPermissions(int $usuarioId): void {
    $db = getDB();
    $stmt = $db->prepare("
        SELECT DISTINCT p.nombre
        FROM permisos p
        JOIN rol_permisos rp ON p.id = rp.permiso_id
        JOIN usuario_roles ur ON rp.rol_id = ur.rol_id
        WHERE ur.usuario_id = ?
    ");
    $stmt->execute([$usuarioId]);
    $_SESSION['permisos'] = $stmt->fetchAll(PDO::FETCH_COLUMN);

    // Cargar también los nombres de rol
    $stmt2 = $db->prepare("
        SELECT r.nombre FROM roles r
        JOIN usuario_roles ur ON r.id = ur.rol_id
        WHERE ur.usuario_id = ?
    ");
    $stmt2->execute([$usuarioId]);
    $_SESSION['roles'] = $stmt2->fetchAll(PDO::FETCH_COLUMN);
}

// ── Auditoría y historial ─────────────────────────────────────────────
function logAcceso(int $usuarioId, bool $exito = true): void {
    try {
        $db = getDB();
        $stmt = $db->prepare("INSERT INTO historial_acceso (usuario_id, ip, user_agent, exito) VALUES (?,?,?,?)");
        $stmt->execute([
            $usuarioId,
            $_SERVER['REMOTE_ADDR'] ?? 'unknown',
            $_SERVER['HTTP_USER_AGENT'] ?? '',
            (int)$exito
        ]);
    } catch (Exception $e) { /* silencioso */ }
}

function logAuditoria(string $accion, ?string $tabla = null, ?int $registroId = null, mixed $detalle = null): void {
    if (!isLoggedIn()) return;
    try {
        $db = getDB();
        $stmt = $db->prepare("INSERT INTO auditoria (usuario_id, accion, tabla_afectada, registro_id, detalle_json, ip) VALUES (?,?,?,?,?,?)");
        $stmt->execute([
            $_SESSION['usuario_id'],
            $accion,
            $tabla,
            $registroId,
            $detalle !== null ? json_encode($detalle, JSON_UNESCAPED_UNICODE) : null,
            $_SERVER['REMOTE_ADDR'] ?? 'unknown'
        ]);
    } catch (Exception $e) { /* silencioso */ }
}

// ── Helpers HTTP ──────────────────────────────────────────────────────
function jsonResponse(mixed $data, int $code = 200): void {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function jsonError(string $msg, int $code = 400): void {
    jsonResponse(['success' => false, 'error' => $msg], $code);
}

function jsonSuccess(mixed $data = [], string $msg = 'OK'): void {
    jsonResponse(array_merge(['success' => true, 'message' => $msg], is_array($data) ? $data : ['data' => $data]));
}

function getCorsHeaders(): void {
    header('Access-Control-Allow-Origin: *');
    header('Access-Control-Allow-Headers: Content-Type, X-Requested-With');
    header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
    if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(200); exit; }
}

function getBody(): array {
    $body = json_decode(file_get_contents('php://input'), true);
    return is_array($body) ? $body : [];
}
