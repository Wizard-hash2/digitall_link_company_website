/* ============================================
   DigitalLink Graphics — API Client
   Centralized fetch logic with JWT auth handling.
   Used by both the public site and admin dashboard.
   ============================================ */

const API = (() => {

  // ── Configuration ──────────────────────────────────────
  // When served from the same FastAPI server, this is just '/api'.
  // Override by setting window.API_BASE_URL before this script loads.
  const BASE_URL = window.API_BASE_URL || '/api';

  // ── Token management ───────────────────────────────────
  const TOKEN_KEY = 'dlg_admin_token';
  const ADMIN_KEY = 'dlg_admin_info';

  function getToken() {
    return localStorage.getItem(TOKEN_KEY);
  }

  function setToken(token) {
    localStorage.setItem(TOKEN_KEY, token);
  }

  function getAdminInfo() {
    const raw = localStorage.getItem(ADMIN_KEY);
    return raw ? JSON.parse(raw) : null;
  }

  function setAdminInfo(info) {
    localStorage.setItem(ADMIN_KEY, JSON.stringify(info));
  }

  function clearAuth() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(ADMIN_KEY);
  }

  function isLoggedIn() {
    return !!getToken();
  }

  // ── Core request helper ────────────────────────────────
  async function request(endpoint, options = {}) {
    const url = `${BASE_URL}${endpoint}`;
    const token = getToken();

    const headers = { ...options.headers };

    // Attach JWT if available
    if (token && !options.skipAuth) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    // Don't set Content-Type for FormData (browser sets boundary)
    if (options.body instanceof FormData) {
      delete headers['Content-Type'];
    } else if (options.body && typeof options.body === 'object') {
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(options.body);
    }

    let response;
    try {
      response = await fetch(url, { ...options, headers });
    } catch (err) {
      throw { type: 'network', message: 'Cannot connect to the server. Is the backend running?' };
    }

    // Handle 401 — token expired or invalid
    if (response.status === 401) {
      clearAuth();
      throw { type: 'auth', status: 401, message: 'Session expired. Please log in again.' };
    }

    let data = null;
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      data = await response.json();
    } else if (response.ok && options.responseType === 'blob') {
      data = await response.blob();
    }

    if (!response.ok) {
      throw {
        type: 'http',
        status: response.status,
        message: (data && data.detail) || `Request failed (${response.status})`,
        data,
      };
    }

    return data;
  }

  // ── Auth API ───────────────────────────────────────────
  const auth = {
    async login(username, password) {
      const data = await request('/auth/login', {
        method: 'POST',
        body: { username, password },
        skipAuth: true,
      });
      setToken(data.access_token);
      setAdminInfo(data.admin);
      return data;
    },

    async logout() {
      try {
        await request('/auth/logout', { method: 'POST' });
      } catch (e) {
        // Ignore — we clear locally regardless
      }
      clearAuth();
    },

    async getMe() {
      return request('/auth/me', { method: 'GET' });
    },

    async changePassword(currentPassword, newPassword) {
      return request('/auth/change-password', {
        method: 'PUT',
        body: {
          current_password: currentPassword,
          new_password: newPassword,
        },
      });
    },
  };

  // ── Assets API ─────────────────────────────────────────
  const assets = {
    async list(params = {}) {
      const qs = new URLSearchParams();
      if (params.category) qs.set('category', params.category);
      if (params.search) qs.set('search', params.search);
      if (params.isPublished !== undefined) qs.set('is_published', params.isPublished);
      if (params.page) qs.set('page', params.page);
      if (params.perPage) qs.set('per_page', params.perPage);
      const query = qs.toString();
      return request(`/assets${query ? '?' + query : ''}`, { method: 'GET' });
    },

    async get(id) {
      return request(`/assets/${id}`, { method: 'GET' });
    },

    async upload(file, metadata) {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('title', metadata.title);
      formData.append('category', metadata.category);
      if (metadata.description) formData.append('description', metadata.description);
      if (metadata.tags) formData.append('tags', metadata.tags);
      if (metadata.colors) formData.append('colors', metadata.colors);
      if (metadata.isPublished !== undefined) formData.append('is_published', metadata.isPublished);
      return request('/assets/upload', {
        method: 'POST',
        body: formData,
      });
    },

    async update(id, data) {
      return request(`/assets/${id}`, {
        method: 'PUT',
        body: data,
      });
    },

    async delete(id) {
      return request(`/assets/${id}`, { method: 'DELETE' });
    },

    async downloadFile(id) {
      return request(`/assets/${id}/file`, {
        method: 'GET',
        responseType: 'blob',
      });
    },

    async categorySummary() {
      return request('/assets/categories/summary', { method: 'GET' });
    },
  };

  // ── Dashboard API ──────────────────────────────────────
  const dashboard = {
    async getStats() {
      return request('/dashboard/stats', { method: 'GET' });
    },
  };

  // ── Public exports ─────────────────────────────────────
  return {
    auth, assets, dashboard,
    getToken, getAdminInfo, isLoggedIn, clearAuth,
    BASE_URL,
  };
})();
