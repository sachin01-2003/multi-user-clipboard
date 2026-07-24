import { getAccessToken, getRefreshToken, setTokens, logoutUser } from '../utils/auth';

const getApiBaseUrl = () => {
  const envUrl = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000';
  
  if (typeof window === 'undefined') {
    return envUrl;
  }
  
  try {
    const url = new URL(envUrl);
    // If the configured API host is a local IP or localhost, dynamically match the frontend's current hostname.
    // This allows it to work seamlessly on localhost and any dynamic LAN IP without manual env changes.
    const isLocal = 
      url.hostname === 'localhost' ||
      url.hostname === '127.0.0.1' ||
      url.hostname.startsWith('192.168.') ||
      url.hostname.startsWith('10.') ||
      url.hostname.startsWith('172.');
      
    if (isLocal) {
      return `${url.protocol}//${window.location.hostname}:${url.port || '8000'}`;
    }
  } catch (e) {
    // Ignore URL parsing errors and fall back to envUrl
  }
  
  return envUrl;
};

const API_BASE_URL = getApiBaseUrl();

let isRefreshing = false;
let refreshSubscribers = [];

function subscribeTokenRefresh(cb) {
  refreshSubscribers.push(cb);
}

function onRefreshed(accessToken) {
  refreshSubscribers.forEach((cb) => cb(accessToken));
  refreshSubscribers = [];
}

async function apiRequest(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;
  
  // Set default headers
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  // Inject JWT authorization token if available
  const token = getAccessToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const config = {
    ...options,
    headers,
  };

  try {
    const response = await fetch(url, config);

    // Handle token expiration/unauthorized errors
    if (
      response.status === 401 &&
      !endpoint.includes('/api/auth/login/') &&
      !endpoint.includes('/api/auth/register/') &&
      !endpoint.includes('/api/token/refresh/')
    ) {
      if (isRefreshing) {
        return new Promise((resolve) => {
          subscribeTokenRefresh((newToken) => {
            config.headers['Authorization'] = `Bearer ${newToken}`;
            resolve(apiRequest(endpoint, config));
          });
        });
      }

      isRefreshing = true;

      try {
        const refreshToken = getRefreshToken();
        if (!refreshToken) {
          throw new Error('No refresh token available');
        }

        // Call the backend's token refresh route
        const refreshResponse = await fetch(`${API_BASE_URL}/api/token/refresh/`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ refresh: refreshToken }),
        });

        if (!refreshResponse.ok) {
          throw new Error('Refresh token invalid or expired');
        }

        const refreshData = await refreshResponse.json();
        const newAccessToken = refreshData.access;

        // Save new access token (keeps the existing refresh token)
        setTokens(newAccessToken, refreshToken);

        isRefreshing = false;
        onRefreshed(newAccessToken);

        // Retry the original request
        config.headers['Authorization'] = `Bearer ${newAccessToken}`;
        return apiRequest(endpoint, config);
      } catch (err) {
        isRefreshing = false;
        refreshSubscribers = [];
        logoutUser();
        throw new Error('Session expired. Please log in again.');
      }
    }

    if (response.status === 204) {
      return null;
    }

    const data = await response.json();

    if (!response.ok) {
      // Return custom error message from backend
      const errorMsg = data.detail || data.error || JSON.stringify(data) || 'An error occurred';
      throw new Error(errorMsg);
    }

    return data;
  } catch (error) {
    console.error(`API Request Error (${endpoint}):`, error);
    throw error;
  }
}

export const authAPI = {
  login: async (username, password) => {
    return apiRequest('/api/auth/login/', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  },

  register: async (username, email, password) => {
    // Note: backend expects username, email, password
    return apiRequest('/api/auth/register/', {
      method: 'POST',
      body: JSON.stringify({ username, email, password }),
    });
  },

  getProfile: async () => {
    return apiRequest('/api/auth/me/', {
      method: 'GET',
    });
  },
};

export const clipboardAPI = {
  getItems: async (search = '') => {
    const query = search ? `?search=${encodeURIComponent(search)}` : '';
    return apiRequest(`/api/clipboard/${query}`, {
      method: 'GET',
    });
  },

  createItem: async (content) => {
    return apiRequest('/api/clipboard/', {
      method: 'POST',
      body: JSON.stringify({ content }),
    });
  },

  deleteItem: async (id) => {
    return apiRequest(`/api/clipboard/${id}/`, {
      method: 'DELETE',
    });
  },

  getSharedItems: async () => {
    return apiRequest('/api/shared-clipboard/', {
      method: 'GET',
    });
  },

  copySharedItem: async (id) => {
    return apiRequest(`/api/shared-clipboard/${id}/copy/`, {
      method: 'POST',
    });
  },
};

export const sharingAPI = {
  searchUsers: async (searchQuery) => {
    const query = searchQuery ? `?search=${encodeURIComponent(searchQuery)}` : '';
    return apiRequest(`/api/users/search/${query}`, {
      method: 'GET',
    });
  },

  getShares: async () => {
    return apiRequest('/api/sharing/', {
      method: 'GET',
    });
  },

  shareClipboard: async (sharedWithUserId) => {
    return apiRequest('/api/sharing/', {
      method: 'POST',
      body: JSON.stringify({ shared_with: sharedWithUserId }),
    });
  },

  revokeShare: async (shareId) => {
    return apiRequest(`/api/sharing/${shareId}/`, {
      method: 'DELETE',
    });
  },

  getItemShares: async (itemId) => {
    const query = itemId ? `?item=${itemId}` : '';
    return apiRequest(`/api/sharing/items/${query}`, {
      method: 'GET',
    });
  },

  shareItem: async (itemId, sharedWithUserId) => {
    return apiRequest('/api/sharing/items/', {
      method: 'POST',
      body: JSON.stringify({ item: itemId, shared_with: sharedWithUserId }),
    });
  },

  revokeItemShare: async (shareId) => {
    return apiRequest(`/api/sharing/items/${shareId}/`, {
      method: 'DELETE',
    });
  },
};


