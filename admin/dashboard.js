/* ============================================
   DigitalLink Graphics — Dashboard JavaScript
   Handles: auth guard, navigation, stats,
   asset CRUD, upload, search, pagination, settings
   ============================================ */

// ── State ────────────────────────────────────────────────
let currentPage = 1;
let totalPages = 1;
let perPage = 20;
let currentFilter = { category: '', search: '' };
let selectedFile = null;

// ── Auth guard: redirect to login if not authenticated ───
(async function authGuard() {
  if (!API.isLoggedIn()) {
    window.location.href = 'login.html';
    return;
  }
  // Verify token is still valid
  try {
    const me = await API.auth.getMe();
    populateAdminInfo(me);
  } catch (err) {
    if (err.type === 'auth' || err.status === 401) {
      window.location.href = 'login.html';
    }
  }
})();

// ── Populate admin info in header & settings ─────────────
function populateAdminInfo(admin) {
  const initials = (admin.username || 'A').substring(0, 2).toUpperCase();
  document.getElementById('adminAvatar').textContent = initials.charAt(0);
  document.getElementById('adminName').textContent = admin.username;
  document.getElementById('adminEmail').textContent = admin.email;
  document.getElementById('welcomeName').textContent = admin.username;
  document.getElementById('settingsUsername').textContent = admin.username;
  document.getElementById('settingsEmail').textContent = admin.email;
  document.getElementById('settingsRole').textContent = admin.is_superuser ? 'Super Admin' : 'Admin';
  if (admin.last_login) {
    const d = new Date(admin.last_login);
    document.getElementById('settingsLastLogin').textContent = d.toLocaleString();
  }
}

// ── Toast notifications ──────────────────────────────────
function toast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  const icon = type === 'success' ? '✓' : type === 'error' ? '✕' : 'ℹ';
  el.innerHTML = `<span>${icon}</span><span>${message}</span>`;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateX(100%)';
    setTimeout(() => el.remove(), 300);
  }, 3500);
}

// ── View switching ───────────────────────────────────────
function switchView(view, category) {
  // Hide all sections
  document.querySelectorAll('.view-section').forEach(s => s.classList.add('hidden'));
  // Show target
  const target = document.getElementById(`view-${view}`);
  if (target) target.classList.remove('hidden');

  // Update nav active state
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const activeNav = document.querySelector(`.nav-item[data-view="${view}"]${category ? `[data-category="${category}"]` : ''}`);
  if (activeNav) activeNav.classList.add('active');

  // Load data for the view
  if (view === 'overview') loadOverview();
  if (view === 'assets') {
    if (category) {
      currentFilter.category = category;
      document.getElementById('filterCategory').value = category;
      document.getElementById('assetsTitle').textContent =
        category.charAt(0).toUpperCase() + category.slice(1) + ' Assets';
    } else {
      currentFilter.category = '';
      document.getElementById('filterCategory').value = '';
      document.getElementById('assetsTitle').textContent = 'All Assets';
    }
    currentPage = 1;
    loadAssets();
  }

  // Close mobile sidebar
  closeSidebar();
}

// ── Sidebar toggle (mobile) ──────────────────────────────
const sidebar = document.getElementById('sidebar');
const sidebarOverlay = document.getElementById('sidebarOverlay');
const sidebarToggle = document.getElementById('sidebarToggle');

sidebarToggle.addEventListener('click', () => {
  sidebar.classList.toggle('-translate-x-full');
  sidebarOverlay.classList.toggle('hidden');
});
sidebarOverlay.addEventListener('click', closeSidebar);

function closeSidebar() {
  sidebar.classList.add('-translate-x-full');
  sidebarOverlay.classList.add('hidden');
}

// Nav item clicks
document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', () => {
    const view = item.dataset.view;
    const category = item.dataset.category;
    if (view) switchView(view, category);
  });
});

// ── Logout ───────────────────────────────────────────────
document.getElementById('logoutBtn').addEventListener('click', async () => {
  await API.auth.logout();
  window.location.href = 'login.html';
});

// ── Overview: load stats ─────────────────────────────────
async function loadOverview() {
  try {
    const stats = await API.dashboard.getStats();

    document.getElementById('statTotal').textContent = stats.total_assets;
    document.getElementById('statPublished').textContent = stats.published_assets;
    document.getElementById('statUnpublished').textContent = stats.unpublished_assets;
    document.getElementById('statAdmins').textContent = stats.total_admins;

    // Category breakdown bars
    const maxCount = Math.max(...stats.categories.map(c => c.count), 1);
    const colorMap = {
      logos: '#E31E24', posters: '#60a5fa', signage: '#4ade80',
      banners: '#facc15', cards: '#c084fc', branding: '#f472b6',
    };
    const labelMap = {
      logos: 'Logos', posters: 'Posters', signage: 'Signage',
      banners: 'Banners', cards: 'Cards', branding: 'Branding',
    };
    document.getElementById('categoryBreakdown').innerHTML = stats.categories.map(c => `
      <div class="cat-bar-row">
        <span class="cat-bar-label">${labelMap[c.category] || c.category}</span>
        <div class="cat-bar-track">
          <div class="cat-bar-fill" style="width:${(c.count / maxCount) * 100}%; background:${colorMap[c.category] || '#E31E24'}"></div>
        </div>
        <span class="cat-bar-count">${c.count}</span>
      </div>
    `).join('');

    // Recent uploads
    if (stats.recent_uploads.length === 0) {
      document.getElementById('recentUploads').innerHTML =
        '<div class="text-gray-500 text-sm py-4 text-center">No assets uploaded yet.</div>';
    } else {
      document.getElementById('recentUploads').innerHTML = stats.recent_uploads.map(a => {
        const iconColor = colorMap[a.category] || '#E31E24';
        const date = a.created_at ? new Date(a.created_at).toLocaleDateString() : '';
        return `
          <div class="recent-item" onclick="switchView('assets')" style="cursor:pointer">
            <div class="recent-item-icon" style="background:${iconColor}20">
              <svg class="w-4 h-4" style="color:${iconColor}" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>
            </div>
            <div class="flex-1 min-w-0">
              <div class="text-white text-sm font-medium truncate">${escapeHtml(a.title)}</div>
              <div class="text-gray-500 text-xs">${labelMap[a.category] || a.category} · ${date}</div>
            </div>
          </div>
        `;
      }).join('');
    }
  } catch (err) {
    toast('Failed to load dashboard stats: ' + (err.message || 'Unknown error'), 'error');
  }
}

// ── Assets: load list ────────────────────────────────────
async function loadAssets() {
  const tbody = document.getElementById('assetsTableBody');
  tbody.innerHTML = '<tr><td colspan="7" class="text-center text-gray-500 py-8">Loading assets...</td></tr>';

  // Read filter values from the UI
  currentFilter.category = document.getElementById('filterCategory').value;
  currentFilter.search = document.getElementById('searchInput').value;

  try {
    const data = await API.assets.list({
      category: currentFilter.category || undefined,
      search: currentFilter.search || undefined,
      page: currentPage,
      perPage: perPage,
    });

    totalPages = data.total_pages;
    renderAssetsTable(data.assets);
    renderPagination(data);
  } catch (err) {
    if (err.type === 'auth') {
      window.location.href = 'login.html';
      return;
    }
    tbody.innerHTML = `<tr><td colspan="7" class="text-center text-red-400 py-8">${escapeHtml(err.message || 'Failed to load assets')}</td></tr>`;
  }
}

function renderAssetsTable(assets) {
  const tbody = document.getElementById('assetsTableBody');
  if (assets.length === 0) {
    tbody.innerHTML = `
      <tr><td colspan="7" class="text-center py-12">
        <div class="text-gray-500 mb-2">No assets found.</div>
        <button class="btn-primary" onclick="switchView('upload')">Upload Your First Asset</button>
      </td></tr>`;
    return;
  }

  const labelMap = {
    logos: 'Logos', posters: 'Posters', signage: 'Signage',
    banners: 'Banners', cards: 'Cards', branding: 'Branding',
  };

  tbody.innerHTML = assets.map(a => {
    const sizeStr = formatFileSize(a.file_size_bytes);
    const dateStr = a.created_at ? new Date(a.created_at).toLocaleDateString() : '—';
    const tagsStr = (a.tags || []).slice(0, 3).join(', ');
    return `
      <tr class="border-b border-white/5">
        <td class="p-3">
          <div class="text-white text-sm font-medium">${escapeHtml(a.title)}</div>
          ${a.description ? `<div class="text-gray-500 text-xs truncate max-w-xs">${escapeHtml(a.description)}</div>` : ''}
        </td>
        <td class="p-3 hidden md:table-cell">
          <span class="cat-badge cat-${a.category}">${labelMap[a.category] || a.category}</span>
        </td>
        <td class="p-3 hidden lg:table-cell text-gray-400 text-xs">${escapeHtml(tagsStr)}</td>
        <td class="p-3 hidden sm:table-cell text-gray-400 text-xs">${sizeStr}</td>
        <td class="p-3 hidden lg:table-cell text-gray-400 text-xs">${dateStr}</td>
        <td class="p-3 text-center">
          ${a.is_published
            ? '<span class="status-published">● Published</span>'
            : '<span class="status-draft">● Draft</span>'}
        </td>
        <td class="p-3">
          <div class="flex items-center justify-end gap-1">
            <button class="action-btn" onclick="downloadAsset(${a.id})" title="Download">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/></svg>
            </button>
            <button class="action-btn" onclick="openEditModal(${a.id})" title="Edit">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>
            </button>
            <button class="action-btn delete" onclick="deleteAsset(${a.id}, '${escapeHtml(a.title)}')" title="Delete">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
            </button>
          </div>
        </td>
      </tr>`;
  }).join('');
}

function renderPagination(data) {
  document.getElementById('paginationInfo').textContent =
    `${data.total} asset${data.total !== 1 ? 's' : ''}`;
  document.getElementById('pageInfo').textContent = `${data.page} / ${data.total_pages || 1}`;
  document.getElementById('prevPage').disabled = data.page <= 1;
  document.getElementById('nextPage').disabled = data.page >= data.total_pages;
}

document.getElementById('prevPage').addEventListener('click', () => {
  if (currentPage > 1) { currentPage--; loadAssets(); }
});
document.getElementById('nextPage').addEventListener('click', () => {
  if (currentPage < totalPages) { currentPage++; loadAssets(); }
});

// Filter listeners
document.getElementById('filterCategory').addEventListener('change', () => { currentPage = 1; loadAssets(); });
let searchTimer;
document.getElementById('searchInput').addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => { currentPage = 1; loadAssets(); }, 400);
});

// ── Download asset ───────────────────────────────────────
async function downloadAsset(id) {
  try {
    const blob = await API.assets.downloadFile(id);
    // Get the asset to find original filename
    const asset = await API.assets.get(id);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = asset.original_filename || `asset_${id}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast('Download started', 'success');
  } catch (err) {
    toast('Download failed: ' + (err.message || 'Unknown error'), 'error');
  }
}

// ── Delete asset ─────────────────────────────────────────
async function deleteAsset(id, title) {
  if (!confirm(`Delete "${title}"? This will remove the file permanently.`)) return;
  try {
    await API.assets.delete(id);
    toast(`"${title}" deleted successfully`, 'success');
    loadAssets();
    loadOverview(); // refresh stats
  } catch (err) {
    toast('Delete failed: ' + (err.message || 'Unknown error'), 'error');
  }
}

// ── Edit modal ───────────────────────────────────────────
async function openEditModal(id) {
  try {
    const asset = await API.assets.get(id);
    document.getElementById('editId').value = asset.id;
    document.getElementById('editTitle').value = asset.title;
    document.getElementById('editCategory').value = asset.category;
    document.getElementById('editDescription').value = asset.description || '';
    document.getElementById('editTags').value = (asset.tags || []).join(', ');
    document.getElementById('editColors').value = (asset.colors || []).join(', ');
    document.getElementById('editPublished').checked = asset.is_published;
    document.getElementById('editError').classList.add('hidden');
    document.getElementById('editModal').classList.remove('hidden');
  } catch (err) {
    toast('Failed to load asset: ' + (err.message || 'Unknown error'), 'error');
  }
}

function closeEditModal() {
  document.getElementById('editModal').classList.add('hidden');
}

document.getElementById('editForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('editId').value;
  const errBox = document.getElementById('editError');
  errBox.classList.add('hidden');

  try {
    await API.assets.update(id, {
      title: document.getElementById('editTitle').value.trim(),
      category: document.getElementById('editCategory').value,
      description: document.getElementById('editDescription').value.trim() || null,
      tags: document.getElementById('editTags').value.trim() || null,
      colors: document.getElementById('editColors').value.trim() || null,
      is_published: document.getElementById('editPublished').checked,
    });
    toast('Asset updated successfully', 'success');
    closeEditModal();
    loadAssets();
  } catch (err) {
    errBox.textContent = err.message || 'Failed to update asset';
    errBox.classList.remove('hidden');
  }
});

// ── Upload: file handling ────────────────────────────────
const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('fileInput');
const filePreview = document.getElementById('filePreview');
const previewFilename = document.getElementById('previewFilename');
const previewFilesize = document.getElementById('previewFilesize');
const uploadSubmitBtn = document.getElementById('uploadSubmitBtn');

dropZone.addEventListener('click', () => fileInput.click());
dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.classList.add('dragover'); });
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
dropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropZone.classList.remove('dragover');
  if (e.dataTransfer.files.length) handleFileSelect(e.dataTransfer.files[0]);
});
fileInput.addEventListener('change', (e) => {
  if (e.target.files.length) handleFileSelect(e.target.files[0]);
});

function handleFileSelect(file) {
  selectedFile = file;
  previewFilename.textContent = file.name;
  previewFilesize.textContent = formatFileSize(file.size);
  filePreview.classList.remove('hidden');
  uploadSubmitBtn.disabled = false;
}

document.getElementById('removeFile').addEventListener('click', () => {
  resetFileSelection();
});

function resetFileSelection() {
  selectedFile = null;
  fileInput.value = '';
  filePreview.classList.add('hidden');
  uploadSubmitBtn.disabled = true;
}

function resetUploadForm() {
  document.getElementById('uploadForm').reset();
  resetFileSelection();
  document.getElementById('uploadError').classList.add('hidden');
  document.getElementById('uploadSuccess').classList.add('hidden');
}

// ── Upload form submit ───────────────────────────────────
document.getElementById('uploadForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const errBox = document.getElementById('uploadError');
  const successBox = document.getElementById('uploadSuccess');
  errBox.classList.add('hidden');
  successBox.classList.add('hidden');

  if (!selectedFile) {
    errBox.textContent = 'Please select a file to upload.';
    errBox.classList.remove('hidden');
    return;
  }

  const metadata = {
    title: document.getElementById('uploadTitle').value.trim(),
    category: document.getElementById('uploadCategory').value,
    description: document.getElementById('uploadDescription').value.trim() || null,
    tags: document.getElementById('uploadTags').value.trim() || null,
    colors: document.getElementById('uploadColors').value.trim() || null,
    isPublished: document.getElementById('uploadPublished').checked,
  };

  if (!metadata.title || !metadata.category) {
    errBox.textContent = 'Title and category are required.';
    errBox.classList.remove('hidden');
    return;
  }

  uploadSubmitBtn.disabled = true;
  uploadSubmitBtn.innerHTML = '<svg class="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"/><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg> Uploading...';

  try {
    const result = await API.assets.upload(selectedFile, metadata);
    successBox.textContent = `"${result.title}" uploaded successfully! (ID: ${result.id})`;
    successBox.classList.remove('hidden');
    toast('Asset uploaded successfully', 'success');
    resetUploadForm();
  } catch (err) {
    errBox.textContent = err.message || 'Upload failed. Please try again.';
    errBox.classList.remove('hidden');
    toast('Upload failed', 'error');
  } finally {
    uploadSubmitBtn.disabled = false;
    uploadSubmitBtn.innerHTML = '<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"/></svg> Upload Asset';
    if (!selectedFile) uploadSubmitBtn.disabled = true;
  }
});

// ── Settings: change password ────────────────────────────
document.getElementById('passwordForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const errBox = document.getElementById('passwordError');
  const successBox = document.getElementById('passwordSuccess');
  errBox.classList.add('hidden');
  successBox.classList.add('hidden');

  const current = document.getElementById('currentPassword').value;
  const newPwd = document.getElementById('newPassword').value;
  const confirm = document.getElementById('confirmPassword').value;

  if (newPwd !== confirm) {
    errBox.textContent = 'New passwords do not match.';
    errBox.classList.remove('hidden');
    return;
  }
  if (newPwd.length < 8) {
    errBox.textContent = 'New password must be at least 8 characters.';
    errBox.classList.remove('hidden');
    return;
  }

  try {
    await API.auth.changePassword(current, newPwd);
    successBox.textContent = 'Password changed successfully.';
    successBox.classList.remove('hidden');
    document.getElementById('passwordForm').reset();
    toast('Password updated', 'success');
  } catch (err) {
    errBox.textContent = err.message || 'Failed to change password.';
    errBox.classList.remove('hidden');
  }
});

// ── Utilities ────────────────────────────────────────────
function formatFileSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

function escapeHtml(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// ── Load overview on initial render ──────────────────────
loadOverview();
