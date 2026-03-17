<?php
// api/auth.php - Autenticación: login, register, logout, change-password, forgot-password
require_once __DIR__ . '/../config/auth.php';
getCorsHeaders();
header('Content-Type: application/json; charset=utf-8');

$action = $_GET['action'] ?? '';

switch ($action) {
    case 'login':       handleLogin();          break;
    case 'register':    handleRegister();       break;
    case 'logout':      handleLogout();         break;
    case 'me':          handleMe();             break;
    case 'change-password':   handleChangePassword();  break;
    case 'forgot-password':   handleForgotPassword();  break;
    case 'reset-password':    handleResetPassword();   break;
    default: jsonError('Acción no válida', 404);
}

// ── Login ─────────────────────────────────────────────────────────────
function handleLogin(): void {
    $data = getBody();
    $email    = trim($data['email']    ?? '');
    $password = trim($data['password'] ?? '');

    if (!$email || !$password) jsonError('Email y contraseña son requeridos.');

    $db = getDB();
    $stmt = $db->prepare("SELECT id, nombre, email, password_hash, activo FROM usuarios WHERE email = ?");
    $stmt->execute([$email]);
    $user = $stmt->fetch();

    if (!$user || !password_verify($password, $user['password_hash'])) {
        // Intentar loguear el fallo si encontramos el usuario
        if ($user) logAcceso($user['id'], false);
        jsonError('Credenciales incorrectas.', 401);
    }

    if (!$user['activo']) jsonError('Cuenta desactivada. Contacta al administrador.', 403);

    // Iniciar sesión
    session_regenerate_id(true);
    $_SESSION['usuario_id'] = $user['id'];
    $_SESSION['nombre']     = $user['nombre'];
    $_SESSION['email']      = $user['email'];
    loadUserPermissions($user['id']);
    logAcceso($user['id'], true);
    logAuditoria('LOGIN', 'usuarios', $user['id'], ['email' => $user['email']]);

    jsonSuccess([
        'usuario' => [
            'id'       => $user['id'],
            'nombre'   => $user['nombre'],
            'email'    => $user['email'],
            'roles'    => $_SESSION['roles']    ?? [],
            'permisos' => $_SESSION['permisos'] ?? [],
        ]
    ], 'Sesión iniciada correctamente.');
}

// ── Register ─────────────────────────────────────────────────────────
function handleRegister(): void {
    $data     = getBody();
    $nombre   = trim($data['nombre']   ?? '');
    $email    = trim($data['email']    ?? '');
    $password = trim($data['password'] ?? '');

    if (!$nombre || !$email || !$password) jsonError('Todos los campos son requeridos.');
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) jsonError('Email inválido.');
    if (strlen($password) < 8) jsonError('La contraseña debe tener al menos 8 caracteres.');

    $db = getDB();
    // Verificar email único
    $stmt = $db->prepare("SELECT id FROM usuarios WHERE email = ?");
    $stmt->execute([$email]);
    if ($stmt->fetch()) jsonError('El email ya está registrado.');

    $hash = password_hash($password, PASSWORD_BCRYPT, ['cost' => 12]);
    $stmt = $db->prepare("INSERT INTO usuarios (nombre, email, password_hash) VALUES (?,?,?)");
    $stmt->execute([$nombre, $email, $hash]);
    $newId = $db->lastInsertId();

    // Asignar rol "Usuario Regular" (id=3) por defecto
    $stmt = $db->prepare("INSERT INTO usuario_roles (usuario_id, rol_id) VALUES (?,3)");
    $stmt->execute([$newId]);

    logAuditoria('REGISTER', 'usuarios', $newId, ['email' => $email]);

    jsonSuccess(['usuario_id' => $newId], 'Usuario registrado correctamente.');
}

// ── Logout ────────────────────────────────────────────────────────────
function handleLogout(): void {
    if (isLoggedIn()) {
        logAuditoria('LOGOUT', 'usuarios', $_SESSION['usuario_id']);
    }
    session_destroy();
    jsonSuccess([], 'Sesión cerrada.');
}

// ── Me (datos del usuario actual) ─────────────────────────────────────
function handleMe(): void {
    requireLogin();
    jsonSuccess([
        'usuario' => [
            'id'       => $_SESSION['usuario_id'],
            'nombre'   => $_SESSION['nombre'],
            'email'    => $_SESSION['email'],
            'roles'    => $_SESSION['roles']    ?? [],
            'permisos' => $_SESSION['permisos'] ?? [],
        ]
    ]);
}

// ── Change Password ───────────────────────────────────────────────────
function handleChangePassword(): void {
    requireLogin();
    $data        = getBody();
    $actual      = trim($data['password_actual']  ?? '');
    $nueva       = trim($data['password_nueva']   ?? '');
    $confirmacion= trim($data['confirmacion']     ?? '');

    if (!$actual || !$nueva || !$confirmacion) jsonError('Todos los campos son requeridos.');
    if ($nueva !== $confirmacion) jsonError('Las contraseñas nuevas no coinciden.');
    if (strlen($nueva) < 8) jsonError('La nueva contraseña debe tener al menos 8 caracteres.');

    $db = getDB();
    $stmt = $db->prepare("SELECT password_hash FROM usuarios WHERE id = ?");
    $stmt->execute([$_SESSION['usuario_id']]);
    $user = $stmt->fetch();

    if (!password_verify($actual, $user['password_hash'])) jsonError('La contraseña actual es incorrecta.');

    $hash = password_hash($nueva, PASSWORD_BCRYPT, ['cost' => 12]);
    $stmt = $db->prepare("UPDATE usuarios SET password_hash = ? WHERE id = ?");
    $stmt->execute([$hash, $_SESSION['usuario_id']]);

    logAuditoria('CHANGE_PASSWORD', 'usuarios', $_SESSION['usuario_id']);
    jsonSuccess([], 'Contraseña actualizada correctamente.');
}

// ── Forgot Password ───────────────────────────────────────────────────
function handleForgotPassword(): void {
    $data  = getBody();
    $email = trim($data['email'] ?? '');
    if (!$email) jsonError('El email es requerido.');

    $db = getDB();
    $stmt = $db->prepare("SELECT id FROM usuarios WHERE email = ? AND activo = 1");
    $stmt->execute([$email]);
    $user = $stmt->fetch();

    // Siempre responder igual (seguridad)
    if ($user) {
        $token   = bin2hex(random_bytes(32));
        $expira  = date('Y-m-d H:i:s', strtotime('+1 hour'));
        $stmt = $db->prepare("UPDATE usuarios SET token_recuperacion = ?, token_expira = ? WHERE id = ?");
        $stmt->execute([$token, $expira, $user['id']]);
        logAuditoria('FORGOT_PASSWORD', 'usuarios', $user['id'], ['email' => $email]);
        // En producción se enviaría un email. Devolvemos el token para que el front lo use en dev.
        jsonSuccess(['token' => $token], 'Si el email existe, recibirás instrucciones en breve.');
    }

    jsonSuccess([], 'Si el email existe, recibirás instrucciones en breve.');
}

// ── Reset Password ────────────────────────────────────────────────────
function handleResetPassword(): void {
    $data     = getBody();
    $token    = trim($data['token']    ?? '');
    $nueva    = trim($data['password'] ?? '');

    if (!$token || !$nueva) jsonError('Token y nueva contraseña son requeridos.');
    if (strlen($nueva) < 8) jsonError('La contraseña debe tener al menos 8 caracteres.');

    $db = getDB();
    $stmt = $db->prepare("SELECT id FROM usuarios WHERE token_recuperacion = ? AND token_expira > NOW()");
    $stmt->execute([$token]);
    $user = $stmt->fetch();

    if (!$user) jsonError('Token inválido o expirado.', 400);

    $hash = password_hash($nueva, PASSWORD_BCRYPT, ['cost' => 12]);
    $stmt = $db->prepare("UPDATE usuarios SET password_hash = ?, token_recuperacion = NULL, token_expira = NULL WHERE id = ?");
    $stmt->execute([$hash, $user['id']]);

    logAuditoria('RESET_PASSWORD', 'usuarios', $user['id']);
    jsonSuccess([], 'Contraseña restablecida correctamente.');
}
