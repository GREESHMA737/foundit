// FoundIt Client API Helper
const Api = (() => {
  // Use cached session (fast). On 401, refresh token and retry once.
  function getCachedToken() {
    return window.currentSession?.access_token || null;
  }

  async function getFreshToken() {
    if (window.supabaseClient) {
      const { data: { session } } = await window.supabaseClient.auth.getSession();
      if (session) {
        window.currentSession = session;
        return session.access_token;
      }
    }
    return null;
  }

  // Base request handler with automatic token refresh on 401
  async function request(url, options = {}, isRetry = false) {
    const token = isRetry ? await getFreshToken() : getCachedToken();
    
    const headers = {
      ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
      ...options.headers
    };

    if (options.body && !(options.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(options.body);
    }

    const response = await fetch(url, { ...options, headers });

    // On 401 and first attempt: refresh token and retry once
    if (response.status === 401 && !isRetry) {
      return request(url, options, true);
    }

    if (!response.ok) {
      const errorResponse = await response.json().catch(() => ({ error: 'An unknown error occurred.' }));
      throw new Error(errorResponse.error || `Network error (status: ${response.status})`);
    }

    return response.json();
  }

  return {
    // 1. Items API
    getItems: async (filters = {}) => {
      const params = new URLSearchParams();
      if (filters.category) params.append('category', filters.category);
      if (filters.type) params.append('type', filters.type);
      if (filters.search) params.append('search', filters.search);
      if (filters.status) params.append('status', filters.status);
      const queryString = params.toString() ? `?${params.toString()}` : '';
      return request(`/api/items${queryString}`);
    },

    getItemById: async (id) => {
      return request(`/api/items/${id}`);
    },

    createItem: async (formData) => {
      return request('/api/items', { method: 'POST', body: formData });
    },

    updateItem: async (id, formData) => {
      return request(`/api/items/${id}`, { method: 'PUT', body: formData });
    },

    deleteItem: async (id) => {
      return request(`/api/items/${id}`, { method: 'DELETE' });
    },

    markAsReturned: async (id) => {
      return request(`/api/items/${id}/returned`, { method: 'PUT' });
    },

    getMyPosts: async () => {
      return request('/api/items/my/posts');
    },

    getMyClaims: async () => {
      return request('/api/claims/my');
    },

    // 2. Claims API
    submitClaim: async (item_id, message) => {
      return request('/api/claims', { method: 'POST', body: { item_id, message } });
    },

    updateClaimStatus: async (id, status) => {
      return request(`/api/claims/${id}`, { method: 'PUT', body: { status } });
    },

    // 3. User Profile API
    getProfile: async () => {
      return request('/api/users/profile');
    },

    updateProfile: async (profileData) => {
      return request('/api/users/profile', { method: 'PUT', body: profileData });
    }
  };
})();
