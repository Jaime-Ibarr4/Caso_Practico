// js/editor.js - Panel editor: CRUD catálogo floral
(async () => {
  if (!(await requireSession())) return;

  // Solo editores y admins
  if (!hasPermission('contenido.escritura') && !hasPermission('contenido.eliminacion')) {
    showToast('No tienes permisos de editor.', 'error');
    setTimeout(() => window.location.href = 'dashboard.html', 1500);
    return;
  }

  renderNavUser();
  if (hasPermission('usuarios.lectura')) {
    const al = document.getElementById('admin-link');
    if (al) al.style.display = '';
  }

  // Emoji map
  const emojis = { 'Rosas':'🌹','Tulipanes':'🌷','Lirios':'⚜️','Orquídeas':'🌸','Girasoles':'🌻','Flores de Campo':'🌼','Aromáticas':'💜','Arreglos':'💐','Crisantemos':'🌺','Peonías':'🌸','General':'🌿' };

  let allItems = [];
  let editingId = null;

  // ── Load items ─────────────────────────────────
  async function loadItems() {
    const res = await api('content.php?action=list');
    allItems = res.contenido || [];
    renderList();
  }

  function renderList(filter = '') {
    const list = document.getElementById('items-list');
    const items = filter
      ? allItems.filter(i => i.titulo.toLowerCase().includes(filter.toLowerCase()))
      : allItems;

    if (!items.length) {
      list.innerHTML = '<div style="color:var(--text-muted);text-align:center;padding:2rem">No hay artículos.</div>';
      return;
    }
    list.innerHTML = items.map(item => `
      <div class="item-row">
        <div class="item-emoji">${emojis[item.categoria] || '🌸'}</div>
        <div class="item-info">
          <div class="item-title">${item.titulo}</div>
          <div class="item-meta">
            <span class="badge badge-rose" style="margin-right:.3rem">${item.categoria}</span>
            $${parseFloat(item.precio).toFixed(2)} · ${item.disponible ? '✅' : '❌'}
          </div>
        </div>
        <div class="item-actions">
          ${hasPermission('contenido.escritura') ? `<button class="btn btn-secondary btn-sm btn-edit" data-id="${item.id}">✏️</button>` : ''}
          ${hasPermission('contenido.eliminacion') ? `<button class="btn btn-danger btn-sm btn-delete" data-id="${item.id}" data-titulo="${item.titulo.replace(/"/g, '&quot;')}">🗑️</button>` : ''}
        </div>
      </div>
    `).join('');
  }

  // Event delegation for Edit/Delete buttons
  document.getElementById('items-list').addEventListener('click', (e) => {
    const editBtn = e.target.closest('.btn-edit');
    const deleteBtn = e.target.closest('.btn-delete');
    
    if (editBtn) {
      editItem(editBtn.dataset.id);
    } else if (deleteBtn) {
      deleteItem(deleteBtn.dataset.id, deleteBtn.dataset.titulo);
    }
  });

  // ── Form logic ────────────────────────────────
  function resetForm() {
    editingId = null;
    document.getElementById('item-id').value = '';
    document.getElementById('item-form').reset();
    document.getElementById('form-title').textContent = 'Nuevo artículo';
    document.getElementById('save-btn').textContent = 'Guardar';
    document.getElementById('preview-emoji').textContent = '🌸';
    document.getElementById('preview-img').style.display = 'none';
    document.getElementById('preview-emoji').style.display = '';
    document.getElementById('form-alert').className = 'alert';
  }

  async function editItem(id) {
    const res = await api('content.php?action=get&id=' + id);
    if (!res.ok) { showToast(res.error, 'error'); return; }
    const item = res.item;
    editingId = id;
    document.getElementById('item-id').value = id;
    document.getElementById('titulo').value       = item.titulo || '';
    document.getElementById('descripcion').value  = item.descripcion || '';
    document.getElementById('precio').value       = item.precio || 0;
    document.getElementById('categoria').value    = item.categoria || 'General';
    document.getElementById('temporada').value    = item.temporada || '';
    document.getElementById('imagen_url').value   = item.imagen_url || '';
    document.getElementById('disponible').checked = !!item.disponible;
    document.getElementById('form-title').textContent = 'Editar: ' + item.titulo;
    document.getElementById('save-btn').textContent = 'Actualizar';
    updatePreview(item.imagen_url, item.categoria);
  }

  async function deleteItem(id, titulo) {
    if (!confirm(`¿Eliminar "${titulo}"?`)) return;
    const res = await api('content.php?action=delete', 'POST', { id });
    if (res.ok) { showToast('Artículo eliminado.', 'success'); loadItems(); resetForm(); }
    else showToast(res.error, 'error');
  }

  function updatePreview(url, cat) {
    if (url) {
      document.getElementById('preview-img').src = url;
      document.getElementById('preview-img').style.display = 'block';
      document.getElementById('preview-emoji').style.display = 'none';
    } else {
      document.getElementById('preview-emoji').textContent = emojis[cat] || '🌸';
      document.getElementById('preview-img').style.display = 'none';
      document.getElementById('preview-emoji').style.display = '';
    }
  }

  document.getElementById('imagen_url').addEventListener('input', e => updatePreview(e.target.value, document.getElementById('categoria').value));
  document.getElementById('categoria').addEventListener('change', e => updatePreview(document.getElementById('imagen_url').value, e.target.value));

  document.getElementById('cancel-btn').addEventListener('click', resetForm);

  document.getElementById('item-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const alertEl = document.getElementById('form-alert');
    alertEl.className = 'alert'; alertEl.textContent = '';

    const body = {
      id:          editingId,
      titulo:       document.getElementById('titulo').value.trim(),
      descripcion:  document.getElementById('descripcion').value.trim(),
      precio:       parseFloat(document.getElementById('precio').value) || 0,
      categoria:    document.getElementById('categoria').value,
      temporada:    document.getElementById('temporada').value.trim(),
      imagen_url:   document.getElementById('imagen_url').value.trim(),
      disponible:   document.getElementById('disponible').checked ? 1 : 0,
    };

    const action = editingId ? 'update' : 'create';
    const btn = document.getElementById('save-btn');
    btn.disabled = true;

    const res = await api('content.php?action=' + action, 'POST', body);
    if (res.ok) {
      showToast(editingId ? 'Artículo actualizado.' : 'Artículo creado.', 'success');
      resetForm(); loadItems();
    } else {
      alertEl.className = 'alert alert-error show';
      alertEl.textContent = res.error || 'Error al guardar.';
    }
    btn.disabled = false;
  });

  // ── Search ───────────────────────────────────
  document.getElementById('search-input').addEventListener('input', (e) => renderList(e.target.value));

  loadItems();
})();
