// js/app.js - Helpers globales, API wrapper, sesión, toast

const BASE_URL = window.location.origin + window.location.pathname.split('/').slice(0, -1).join('/');

// Detectar base de la API según la ubicación de index.html
function apiUrl(endpoint) {
  const base = window.location.origin + '/' +
    window.location.pathname.split('/').filter(Boolean).slice(0, -1).join('/');
  return base + '/api/' + endpoint;
}

// ── API Wrapper ──────────────────────────────────
async function api(endpoint, method = 'GET', body = null) {
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
  };
  if (body && method !== 'GET') opts.body = JSON.stringify(body);
  const res = await fetch(apiUrl(endpoint), opts);
  const data = await res.json().catch(() => ({ error: 'Error inesperado del servidor' }));
  return { ok: res.ok, status: res.status, ...data };
}

// ── Session helpers ──────────────────────────────
let currentUser = null;

async function loadSession() {
  const res = await api('auth.php?action=me');
  if (res.ok && res.usuario) {
    currentUser = res.usuario;
    return true;
  }
  currentUser = null;
  return false;
}

function hasPermission(permiso) {
  if (!currentUser) return false;
  const userPerms = currentUser.permisos || [];
  if (Array.isArray(permiso)) {
    return permiso.some(p => userPerms.includes(p));
  }
  return userPerms.includes(permiso);
}

function hasRole(rol) {
  if (!currentUser) return false;
  return currentUser.roles?.includes(rol) ?? false;
}

async function logout() {
  await api('auth.php?action=logout', 'POST');
  window.location.href = 'login.html';
}

// ── Guards (call at top of each protected page) ──
async function requireSession(redirect = 'login.html') {
  const ok = await loadSession();
  if (!ok) { window.location.href = redirect; return false; }
  return true;
}

async function requireGuest(redirect = 'dashboard.html') {
  const ok = await loadSession();
  if (ok) { window.location.href = redirect; return false; }
  return true;
}

// ── Toast ────────────────────────────────────────
function showToast(message, type = 'info', duration = 3500) {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    document.body.appendChild(container);
  }
  const icons = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span>${icons[type] || '🔔'}</span><span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), duration);
}

// ── DOM helpers ──────────────────────────────────
function el(sel) { return document.querySelector(sel); }
function els(sel) { return document.querySelectorAll(sel); }
function setHTML(sel, html) { const e = el(sel); if (e) e.innerHTML = html; }
function show(sel) { const e = el(sel); if (e) e.style.display = ''; }
function hide(sel) { const e = el(sel); if (e) e.style.display = 'none'; }

// ── Role badge color ─────────────────────────────
function roleBadgeClass(rol) {
  const map = { 'Administrador': 'badge-rose', 'Editor': 'badge-teal', 'Usuario Regular': 'badge-purple' };
  return map[rol] || 'badge-gold';
}

// ── Tabs ─────────────────────────────────────────
function initTabs(containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;
  const buttons = container.querySelectorAll('.tab-btn');
  const panes   = container.querySelectorAll('.tab-pane');
  buttons.forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      buttons.forEach(b => b.classList.toggle('active', b === btn));
      panes.forEach(p => p.classList.toggle('active', p.id === target));
    });
  });
}

// ── Nav user info ─────────────────────────────────
function renderNavUser() {
  const nameEl = document.getElementById('nav-user-name');
  const avatarEl = document.getElementById('nav-avatar');
  if (!currentUser) return;
  if (nameEl) nameEl.textContent = currentUser.nombre;
  if (avatarEl) avatarEl.textContent = currentUser.nombre?.charAt(0).toUpperCase() || '?';
}

// ── Format date ───────────────────────────────────
function fmtDate(str) {
  if (!str) return '—';
  return new Date(str).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' });
}

// ── Dropdown Toggle Logic ─────────────────────────
document.addEventListener('click', (e) => {
  const avatar = document.getElementById('nav-avatar');
  const menu = document.querySelector('.dropdown-menu');
  
  if (avatar && avatar.contains(e.target)) {
    menu?.classList.toggle('show');
  } else if (menu && menu.classList.contains('show')) {
    if (!menu.contains(e.target)) {
      menu.classList.remove('show');
    }
  }
});

// ── Shared Modal: Change Password ──────────────────
document.addEventListener('DOMContentLoaded', () => {
  const btn = document.getElementById('change-pass-btn');
  const modal = document.getElementById('change-pass-modal');
  const close = document.getElementById('close-pass-modal');
  const form = document.getElementById('change-pass-form');

  if (btn && modal) {
    btn.addEventListener('click', () => {
      modal.classList.add('open');
      const menu = document.querySelector('.dropdown-menu');
      menu?.classList.remove('show');
    });
  }

  if (close && modal) {
    close.addEventListener('click', () => modal.classList.remove('open'));
    modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.remove('open'); });
  }

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const alert = document.getElementById('change-pass-alert');
      if (alert) {
        alert.className = 'alert'; alert.textContent = ''; alert.classList.remove('show');
      }

      const password_actual = document.getElementById('cp-actual').value;
      const password_nueva  = document.getElementById('cp-nueva').value;
      const confirmacion    = document.getElementById('cp-confirm').value;

      if (password_nueva !== confirmacion) {
        if (alert) {
          alert.className = 'alert alert-error show';
          alert.textContent = 'Las contraseñas nuevas no coinciden.';
        }
        return;
      }

      const submitBtn = document.getElementById('cp-btn');
      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Guardando...'; }

      const res = await api('auth.php?action=change-password', 'POST', { password_actual, password_nueva, confirmacion });
      
      if (res.ok) {
        if (alert) {
          alert.className = 'alert alert-success show';
          alert.textContent = '✅ Contraseña actualizada correctamente.';
        }
        form.reset();
        setTimeout(() => modal.classList.remove('open'), 1500);
      } else {
        if (alert) {
          alert.className = 'alert alert-error show';
          alert.textContent = res.error || 'Error al cambiar contraseña.';
        }
      }
      if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Actualizar contraseña'; }
    });
  }
});
