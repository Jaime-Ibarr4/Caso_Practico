// js/admin.js - Panel de administración completo
(async () => {
  if (!(await requireSession())) return;

  // Solo admin (requiere al menos lectura de usuarios o roles)
  if (!hasPermission(['usuarios.lectura', 'roles.lectura', 'auditoria.lectura'])) {
    showToast('Acceso denegado al panel de administración.', 'error');
    setTimeout(() => window.location.href = 'dashboard.html', 1500);
    return;
  }

  renderNavUser();
  initTabs('admin-tabs');

  // Cargar datos al inicio y al cambiar de tab
  loadStats();
  loadUsers();

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      if (tab === 'tab-users')   loadUsers();
      if (tab === 'tab-roles')   loadRolesTab();
      if (tab === 'tab-access')  loadAccessLogs();
      if (tab === 'tab-audit')   loadAuditLogs();
    });
  });

  document.getElementById('refresh-users-btn').addEventListener('click', loadUsers);

  // ── STATS ──────────────────────────────────────
  async function loadStats() {
    const res = await api('audit.php?action=stats');
    if (!res.ok) return;
    const s = res.stats;
    document.getElementById('stat-usuarios').textContent  = s.total_usuarios;
    document.getElementById('stat-contenido').textContent = s.total_contenido;
    document.getElementById('stat-accesos').textContent   = s.accesos_hoy;
    document.getElementById('stat-audit').textContent     = s.total_auditoria;
  }

  // ── USERS TAB ──────────────────────────────────
  let allUsers = [];
  let allRoles = [];

  async function loadUsers() {
    const res  = await api('users.php?action=list');
    const res2 = await api('roles.php?action=list');
    allUsers = res.usuarios || [];
    allRoles = res2.roles   || [];
    renderUsers();
  }

  function renderUsers(filter = '') {
    const tbody = document.getElementById('users-tbody');
    const users = filter
      ? allUsers.filter(u => u.nombre.toLowerCase().includes(filter) || u.email.toLowerCase().includes(filter))
      : allUsers;

    if (!users.length) {
      tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:2rem">No hay usuarios.</td></tr>';
      return;
    }

    tbody.innerHTML = users.map(u => `
      <tr>
        <td>
          <div class="user-info">
            <div class="user-avatar-sm">${u.nombre?.charAt(0).toUpperCase() || '?'}</div>
            <div><div class="user-name">${u.nombre}</div><div class="user-email">${u.email}</div></div>
          </div>
        </td>
        <td>
          ${u.roles
            ? u.roles.split(', ').map(r => `<span class="badge ${roleBadgeClass(r)}" style="margin:.15rem">${r}</span>`).join('')
            : '<span class="badge badge-danger">Sin rol</span>'}
        </td>
        <td>
          <span class="badge ${u.activo ? 'badge-success' : 'badge-danger'}">${u.activo ? '✅ Activo' : '❌ Inactivo'}</span>
        </td>
        <td><span style="font-size:.8rem;color:var(--text-secondary)">${fmtDate(u.created_at)}</span></td>
        <td>
          <div style="display:flex;gap:.35rem;flex-wrap:wrap">
            <button class="btn btn-secondary btn-sm" onclick="openAssignRole(${u.id})">🎭 Roles</button>
            <button class="btn btn-secondary btn-sm" onclick="toggleActive(${u.id})">${u.activo ? '🔒' : '🔓'}</button>
            ${u.id !== currentUser.id
              ? `<button class="btn btn-danger btn-sm" onclick="deleteUser(${u.id}, '${u.nombre.replace(/'/g,"\\'")}')">🗑️</button>`
              : ''}
          </div>
        </td>
      </tr>
    `).join('');
  }

  document.getElementById('user-search').addEventListener('input', e => renderUsers(e.target.value.toLowerCase()));

  window.toggleActive = async (id) => {
    const res = await api('users.php?action=toggle-active', 'POST', { id });
    if (res.ok) { showToast('Estado actualizado.', 'success'); loadUsers(); }
    else showToast(res.error, 'error');
  };

  window.deleteUser = async (id, nombre) => {
    if (!confirm(`¿Eliminar al usuario "${nombre}"? Esta acción no se puede deshacer.`)) return;
    const res = await api('users.php?action=delete', 'POST', { id });
    if (res.ok) { showToast('Usuario eliminado.', 'success'); loadUsers(); }
    else showToast(res.error, 'error');
  };

  // ── ASSIGN ROLE MODAL ──────────────────────────
  let assignUserId = null;
  let assignUserRoles = [];

  window.openAssignRole = async (userId) => {
    const res = await api('users.php?action=get&id=' + userId);
    if (!res.ok) { showToast(res.error, 'error'); return; }
    assignUserId = userId;
    assignUserRoles = res.usuario.roles.map(r => r.id);
    document.getElementById('assign-user-info').innerHTML = `
      <strong>${res.usuario.nombre}</strong> · ${res.usuario.email}`;
    const list = document.getElementById('assign-roles-list');
    list.innerHTML = allRoles.map(r => `
      <label style="display:flex;align-items:center;gap:.6rem;cursor:pointer;padding:.5rem .8rem;border-radius:6px;background:rgba(255,255,255,0.04);">
        <input type="checkbox" class="perm-check" data-role-id="${r.id}"
               ${assignUserRoles.includes(r.id) ? 'checked' : ''}
               onchange="toggleUserRole(${userId}, ${r.id}, this.checked)">
        <span>
          <strong class="badge ${roleBadgeClass(r.nombre)}">${r.nombre}</strong>
          <span style="font-size:.78rem;color:var(--text-secondary);margin-left:.4rem">${r.descripcion || ''}</span>
        </span>
      </label>
    `).join('');
    document.getElementById('assign-role-modal').classList.add('open');
  };

  window.toggleUserRole = async (userId, rolId, checked) => {
    const action = checked ? 'assign-role' : 'revoke-role';
    const res = await api('users.php?action=' + action, 'POST', { usuario_id: userId, rol_id: rolId });
    if (res.ok) { showToast(checked ? 'Rol asignado.' : 'Rol revocado.', 'success'); loadUsers(); }
    else { showToast(res.error, 'error'); }
  };

  document.getElementById('close-assign-modal').addEventListener('click', () => {
    document.getElementById('assign-role-modal').classList.remove('open');
  });
  document.getElementById('assign-role-modal').addEventListener('click', e => {
    if (e.target === document.getElementById('assign-role-modal'))
      document.getElementById('assign-role-modal').classList.remove('open');
  });

  // ── ROLES TAB ──────────────────────────────────
  let allPermisos = [];
  let editingRoleId = null;

  async function loadRolesTab() {
    const [r1, r2] = await Promise.all([api('roles.php?action=list'), api('roles.php?action=list-permisos')]);
    allRoles   = r1.roles    || [];
    allPermisos= r2.permisos || [];
    renderRoles();
    buildPermsMatrix();
  }

  function renderRoles() {
    const grid = document.getElementById('roles-grid');
    grid.innerHTML = allRoles.map(r => `
      <div class="role-card">
        <div class="role-card-header">
          <span class="role-name"><span class="badge ${roleBadgeClass(r.nombre)}">${r.nombre}</span></span>
          <span style="font-size:.78rem;color:var(--text-muted)">${r.total_permisos} permisos</span>
        </div>
        <p class="role-desc">${r.descripcion || '—'}</p>
        <div class="role-perms">
          ${r.permisos ? r.permisos.split(', ').map(p => `<span class="badge badge-purple" style="font-size:.65rem">${p}</span>`).join('') : ''}
        </div>
        <div class="role-card-actions">
          <button class="btn btn-secondary btn-sm" onclick="editRole(${r.id})">✏️ Editar</button>
          ${r.id > 3 ? `<button class="btn btn-danger btn-sm" onclick="deleteRole(${r.id}, '${r.nombre.replace(/'/g,"\\'")}')">🗑️</button>` : ''}
        </div>
      </div>
    `).join('');
  }

  function buildPermsMatrix(currentPerms = []) {
    const areas = [...new Set(allPermisos.map(p => p.area))];
    const tbody = document.getElementById('perms-matrix');
    tbody.innerHTML = areas.map(area => {
      const areaPerms = allPermisos.filter(p => p.area === area);
      const areaIcons = { usuarios:'👥', contenido:'🌸', roles:'🎭', auditoria:'📋', configuracion:'⚙️' };
      return `<tr>
        <td><div class="area-label"><span class="area-icon" style="background:rgba(255,107,157,0.1)">${areaIcons[area]||'📁'}</span> ${area}</div></td>
        ${['lectura','escritura','eliminacion'].map(accion => {
          const perm = areaPerms.find(p => p.accion === accion);
          if (!perm) return '<td></td>';
          return `<td><input type="checkbox" class="perm-check" data-perm-id="${perm.id}" title="${perm.descripcion}" ${currentPerms.includes(perm.id) ? 'checked' : ''}></td>`;
        }).join('')}
      </tr>`;
    }).join('');
  }

  document.getElementById('new-role-btn').addEventListener('click', () => {
    editingRoleId = null;
    document.getElementById('role-id').value = '';
    document.getElementById('role-nombre').value = '';
    document.getElementById('role-desc').value = '';
    document.getElementById('role-form-title').textContent = 'Nuevo Rol';
    document.getElementById('role-save-btn').textContent = 'Crear rol';
    document.getElementById('role-alert').className = 'alert';
    buildPermsMatrix([]);
    document.getElementById('role-form-modal').classList.add('open');
  });

  window.editRole = async (id) => {
    const res = await api('roles.php?action=get&id=' + id);
    if (!res.ok) { showToast(res.error, 'error'); return; }
    const rol = res.rol;
    editingRoleId = id;
    document.getElementById('role-id').value = id;
    document.getElementById('role-nombre').value = rol.nombre;
    document.getElementById('role-desc').value = rol.descripcion || '';
    document.getElementById('role-form-title').textContent = 'Editar: ' + rol.nombre;
    document.getElementById('role-save-btn').textContent = 'Actualizar rol';
    document.getElementById('role-alert').className = 'alert';
    buildPermsMatrix(rol.permiso_ids.map(Number));
    document.getElementById('role-form-modal').classList.add('open');
  };

  window.deleteRole = async (id, nombre) => {
    if (!confirm(`¿Eliminar el rol "${nombre}"?`)) return;
    const res = await api('roles.php?action=delete', 'POST', { id });
    if (res.ok) { showToast('Rol eliminado.', 'success'); loadRolesTab(); }
    else showToast(res.error, 'error');
  };

  document.getElementById('role-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const alertEl = document.getElementById('role-alert');
    alertEl.className = 'alert';
    const nombre = document.getElementById('role-nombre').value.trim();
    const descripcion = document.getElementById('role-desc').value.trim();
    const permiso_ids = [...document.querySelectorAll('#perms-matrix .perm-check:checked')].map(cb => parseInt(cb.dataset.permId));

    const btn = document.getElementById('role-save-btn');
    btn.disabled = true;

    let res;
    if (editingRoleId) {
      res = await api('roles.php?action=update', 'POST', { id: editingRoleId, nombre, descripcion });
      if (res.ok) {
        await api('roles.php?action=set-permisos', 'POST', { rol_id: editingRoleId, permiso_ids });
      }
    } else {
      res = await api('roles.php?action=create', 'POST', { nombre, descripcion, permiso_ids });
    }

    if (res.ok) {
      showToast(editingRoleId ? 'Rol actualizado.' : 'Rol creado.', 'success');
      document.getElementById('role-form-modal').classList.remove('open');
      loadRolesTab();
    } else {
      alertEl.className = 'alert alert-error show';
      alertEl.textContent = res.error || 'Error al guardar.';
    }
    btn.disabled = false;
  });

  document.getElementById('close-role-modal').addEventListener('click', () => document.getElementById('role-form-modal').classList.remove('open'));
  document.getElementById('cancel-role-btn').addEventListener('click', () => document.getElementById('role-form-modal').classList.remove('open'));
  document.getElementById('role-form-modal').addEventListener('click', e => {
    if (e.target === document.getElementById('role-form-modal')) document.getElementById('role-form-modal').classList.remove('open');
  });

  // ── ACCESS LOGS TAB ────────────────────────────
  async function loadAccessLogs() {
    const res = await api('audit.php?action=access-logs&limit=80');
    const tbody = document.getElementById('access-tbody');
    if (!res.ok) { tbody.innerHTML = `<tr><td colspan="5" style="color:var(--danger);text-align:center">${res.error}</td></tr>`; return; }
    const logs = res.logs || [];
    if (!logs.length) { tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:2rem">Sin registros.</td></tr>'; return; }
    tbody.innerHTML = logs.map(l => `
      <tr>
        <td><strong>${l.nombre}</strong></td>
        <td><span class="log-detail">${l.email}</span></td>
        <td><code style="font-size:.78rem">${l.ip}</code></td>
        <td><span class="badge ${l.exito ? 'badge-success' : 'badge-danger'}">${l.exito ? '✅ Éxito' : '❌ Fallo'}</span></td>
        <td><span class="log-time">${fmtDate(l.timestamp)}</span></td>
      </tr>
    `).join('');
  }

  // ── AUDIT LOGS TAB ─────────────────────────────
  async function loadAuditLogs() {
    const res = await api('audit.php?action=actions&limit=80');
    const tbody = document.getElementById('audit-tbody');
    if (!res.ok) { tbody.innerHTML = `<tr><td colspan="6" style="color:var(--danger);text-align:center">${res.error}</td></tr>`; return; }
    const logs = res.logs || [];
    if (!logs.length) { tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:2rem">Sin registros.</td></tr>'; return; }
    tbody.innerHTML = logs.map(l => {
      let detalle = '';
      try { const d = JSON.parse(l.detalle_json); detalle = Object.entries(d).map(([k,v]) => `${k}: ${v}`).join(', '); } catch(e) {}
      return `<tr>
        <td><strong>${l.nombre || 'Sistema'}</strong></td>
        <td><span class="log-action">${l.accion}</span></td>
        <td><code style="font-size:.78rem">${l.tabla_afectada || '—'}</code></td>
        <td><span class="log-detail" title="${detalle}">${detalle || '—'}</span></td>
        <td><code style="font-size:.78rem">${l.ip || '—'}</code></td>
        <td><span class="log-time">${fmtDate(l.timestamp)}</span></td>
      </tr>`;
    }).join('');
  }
})();
