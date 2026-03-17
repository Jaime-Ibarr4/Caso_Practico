// js/dashboard.js - Catálogo floral del usuario
(async () => {
  if (!(await requireSession())) return;
  renderNavUser();

  // Mostrar links según permisos
  if (hasPermission('contenido.escritura') || hasPermission('contenido.eliminacion')) {
    const el = document.getElementById('editor-link');
    if (el) el.style.display = '';
  }
  if (hasPermission('usuarios.lectura') || hasPermission('roles.lectura')) {
    const el = document.getElementById('admin-link');
    if (el) el.style.display = '';
  }

  // Mostrar roles del usuario
  const rolesBar = document.getElementById('user-roles-bar');
  if (rolesBar && currentUser.roles) {
    rolesBar.innerHTML = currentUser.roles.map(r =>
      `<span class="badge ${roleBadgeClass(r)}">${r}</span>`
    ).join('');
  }

  // ── Cargar catálogo ─────────────────────────────
  const grid = document.getElementById('catalog-grid');
  const emojis = { 'Rosas':'🌹','Tulipanes':'🌷','Lirios':'⚜️','Orquídeas':'🌸','Girasoles':'🌻','Flores de Campo':'🌼','Aromáticas':'💜','Arreglos':'💐','Crisantemos':'🌺','Peonías':'🌸','General':'🌿' };

  async function loadCatalog() {
    const search = document.getElementById('search-input').value;
    const cat    = document.getElementById('cat-filter').value;
    let ep = 'content.php?action=list';
    if (cat)    ep += '&categoria=' + encodeURIComponent(cat);
    if (search) ep += '&search=' + encodeURIComponent(search);

    const res = await api(ep);
    if (!res.ok) { grid.innerHTML = `<p style="color:var(--danger);text-align:center;grid-column:1/-1">${res.error}</p>`; return; }

    const items = res.contenido || [];
    if (!items.length) {
      grid.innerHTML = '<div style="color:var(--text-muted);grid-column:1/-1;text-align:center;padding:3rem;">🌵 No se encontraron flores en esta categoría.</div>';
      return;
    }

    grid.innerHTML = items.map(item => `
      <div class="flower-card">
        <div class="card-img">${item.imagen_url
          ? `<img src="${item.imagen_url}" alt="${item.titulo}" style="width:100%;height:100%;object-fit:cover">`
          : (emojis[item.categoria] || '🌸')}</div>
        <div class="card-body">
          <div class="card-title">${item.titulo}</div>
          <p class="card-desc">${item.descripcion || ''}</p>
          <div style="display:flex;gap:.4rem;margin-bottom:.8rem;flex-wrap:wrap;">
            <span class="badge badge-rose">${item.categoria}</span>
            ${item.temporada ? `<span class="badge badge-purple">🗓️ ${item.temporada}</span>` : ''}
            ${item.disponible ? '<span class="badge badge-success">✅ Disponible</span>' : '<span class="badge badge-danger">❌ Agotado</span>'}
          </div>
          <div class="card-footer">
            <span class="card-price">$${parseFloat(item.precio).toFixed(2)}</span>
            <span style="font-size:.75rem;color:var(--text-muted)">por ${item.autor}</span>
          </div>
        </div>
      </div>
    `).join('');
  }

  document.getElementById('search-input').addEventListener('input', debounce(loadCatalog, 350));
  document.getElementById('cat-filter').addEventListener('change', loadCatalog);
  loadCatalog();

  function debounce(fn, ms) {
    let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
  }
})();
