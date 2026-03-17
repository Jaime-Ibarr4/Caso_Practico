// js/auth.js - Login, Registro, Recuperación de contraseña
(async () => {
  const page = window.location.pathname.split('/').pop();

  // Redirigir si ya hay sesión en páginas de auth
  if (['login.html', 'register.html', 'forgot-password.html'].includes(page)) {
    const ok = await loadSession();
    if (ok) { window.location.href = 'dashboard.html'; return; }
  }

  // ── Password toggle helper ──────────────────────
  document.querySelectorAll('.password-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      const inputId = btn.id.replace('toggle-', '').replace('toggle', '');
      // Find the sibling input
      const input = btn.previousElementSibling;
      if (input && input.type) {
        input.type = input.type === 'password' ? 'text' : 'password';
        btn.textContent = input.type === 'password' ? '👁️' : '🙈';
      }
    });
  });

  // ── LOGIN ───────────────────────────────────────
  const loginForm = document.getElementById('login-form');
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const alert = document.getElementById('login-alert');
      alert.className = 'alert'; alert.textContent = ''; alert.classList.remove('show');

      const email    = document.getElementById('email').value.trim();
      const password = document.getElementById('password').value;

      if (!email || !password) {
        alert.className = 'alert alert-error show';
        alert.textContent = 'Por favor completa todos los campos.';
        return;
      }

      const btn = document.getElementById('submit-btn');
      btn.disabled = true; btn.textContent = 'Iniciando sesión...';

      const res = await api('auth.php?action=login', 'POST', { email, password });
      if (res.ok) {
        showToast('¡Bienvenido ' + res.usuario.nombre + '!', 'success');
        const roles = res.usuario.roles || [];
        if (roles.includes('Administrador')) {
          window.location.href = 'admin.html';
        } else if (roles.includes('Editor')) {
          window.location.href = 'editor.html';
        } else {
          window.location.href = 'dashboard.html';
        }
      } else {
        alert.className = 'alert alert-error show';
        alert.textContent = res.error || 'Error al iniciar sesión.';
        btn.disabled = false; btn.textContent = 'Iniciar Sesión';
      }
    });
  }

  // ── REGISTER ────────────────────────────────────
  const regForm = document.getElementById('register-form');
  if (regForm) {
    regForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const alertEl  = document.getElementById('reg-alert');
      alertEl.className = 'alert'; alertEl.textContent = ''; alertEl.classList.remove('show');

      const nombre   = document.getElementById('nombre').value.trim();
      const email    = document.getElementById('email').value.trim();
      const password = document.getElementById('password').value;
      const confirm  = document.getElementById('confirm').value;

      if (!nombre || !email || !password || !confirm) {
        alertEl.className = 'alert alert-error show';
        alertEl.textContent = 'Por favor completa todos los campos.'; return;
      }
      if (password.length < 8) {
        alertEl.className = 'alert alert-error show';
        alertEl.textContent = 'La contraseña debe tener al menos 8 caracteres.'; return;
      }
      if (password !== confirm) {
        alertEl.className = 'alert alert-error show';
        alertEl.textContent = 'Las contraseñas no coinciden.'; return;
      }

      const btn = document.getElementById('submit-btn');
      btn.disabled = true; btn.textContent = 'Creando cuenta...';

      const res = await api('auth.php?action=register', 'POST', { nombre, email, password });
      if (res.ok) {
        alertEl.className = 'alert alert-success show';
        alertEl.textContent = '¡Cuenta creada! Redirigiendo al login...';
        setTimeout(() => window.location.href = 'login.html', 1800);
      } else {
        alertEl.className = 'alert alert-error show';
        alertEl.textContent = res.error || 'Error al registrar.';
        btn.disabled = false; btn.textContent = 'Crear cuenta';
      }
    });
  }

  // ── FORGOT PASSWORD ─────────────────────────────
  const forgotForm = document.getElementById('forgot-form');
  if (forgotForm) {
    forgotForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const alertEl = document.getElementById('forgot-alert');
      const email   = document.getElementById('email').value.trim();
      if (!email) return;

      const btn = document.getElementById('forgot-btn');
      btn.disabled = true; btn.textContent = 'Enviando...';

      const res = await api('auth.php?action=forgot-password', 'POST', { email });
      alertEl.className = 'alert alert-success show';
      alertEl.textContent = res.message || 'Si el correo existe recibirás instrucciones.';

      // En desarrollo: si hay token, mostramos el step 2
      if (res.token) {
        document.getElementById('recovery-token').value = res.token;
        setTimeout(() => {
          document.getElementById('step-request').style.display = 'none';
          document.getElementById('step-reset').style.display = '';
        }, 1500);
      }
      btn.disabled = false; btn.textContent = 'Enviar enlace';
    });
  }

  // ── RESET PASSWORD ──────────────────────────────
  const resetForm = document.getElementById('reset-form');
  if (resetForm) {
    // Check URL token param
    const urlToken = new URLSearchParams(window.location.search).get('token');
    if (urlToken) {
      document.getElementById('recovery-token').value = urlToken;
      document.getElementById('step-request').style.display = 'none';
      document.getElementById('step-reset').style.display = '';
    }

    // Toggle buttons
    document.getElementById('toggle-new')?.addEventListener('click', () => {
      const i = document.getElementById('new-pass');
      i.type = i.type === 'password' ? 'text' : 'password';
    });
    document.getElementById('toggle-confirm')?.addEventListener('click', () => {
      const i = document.getElementById('confirm-pass');
      i.type = i.type === 'password' ? 'text' : 'password';
    });

    resetForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const token   = document.getElementById('recovery-token').value;
      const password = document.getElementById('new-pass').value;
      const confirm  = document.getElementById('confirm-pass').value;
      const alertEl  = document.getElementById('reset-alert');

      if (password.length < 8) {
        alertEl.className = 'alert alert-error show';
        alertEl.textContent = 'Mínimo 8 caracteres.'; return;
      }
      if (password !== confirm) {
        alertEl.className = 'alert alert-error show';
        alertEl.textContent = 'Las contraseñas no coinciden.'; return;
      }

      const btn = document.getElementById('reset-btn');
      btn.disabled = true; btn.textContent = 'Guardando...';
      const res = await api('auth.php?action=reset-password', 'POST', { token, password });
      if (res.ok) {
        alertEl.className = 'alert alert-success show';
        alertEl.textContent = 'Contraseña restablecida. Redirigiendo...';
        setTimeout(() => window.location.href = 'login.html', 2000);
      } else {
        alertEl.className = 'alert alert-error show';
        alertEl.textContent = res.error || 'Token inválido o expirado.';
        btn.disabled = false; btn.textContent = 'Guardar nueva contraseña';
      }
    });
  }
})();
