// Multi-User Clipboard Extension Service Worker (Manifest V3)

console.log('[Multi-User Clipboard Service Worker] Background service worker script loaded.');

// Closure variables for duplicate copy debouncing (discard matches within 1 second)
let lastSyncedContent = '';
let lastSyncedTime = 0;

// Extension Install Lifecycle Event
chrome.runtime.onInstalled.addListener((details) => {
  console.log(`[Multi-User Clipboard Service Worker] Extension installed/updated. Reason: ${details.reason}`);
  
  // Set default settings if not already present
  chrome.storage.local.get(['api_url'], (result) => {
    if (!result.api_url) {
      chrome.storage.local.set({ api_url: 'http://127.0.0.1:8000' }, () => {
        console.log('[Multi-User Clipboard Service Worker] Default API endpoint initialized to: http://127.0.0.1:8000');
      });
    }
  });
});

// Extension Startup Event
chrome.runtime.onStartup.addListener(() => {
  console.log('[Multi-User Clipboard Service Worker] Browser started. Extension background worker initialized.');
});

// Listen to messages from Content Scripts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'captured_copy') {
    console.log('[Clipboard] Service worker received message');
    handleCapturedCopy(message.content);
  } else if (message.action === 'update_api_url') {
    chrome.storage.local.set({ 
      api_url: message.apiUrl,
      app_url: message.appUrl 
    }, () => {
      console.log(`[Multi-User Clipboard Service Worker] Dynamically updated API endpoint to: ${message.apiUrl} and App root to: ${message.appUrl}`);
    });
  }
  
  // Return false to keep message channel open for async responses if needed
  return false;
});

let refreshPromise = null;

function handleSessionExpiration() {
  chrome.storage.local.remove(['accessToken', 'refreshToken', 'user'], () => {
    console.log('[Auth] Session expired (401). Credentials cleared.');
  });
}

async function refreshAccessToken(apiUrl, refreshToken) {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      console.log('[Auth] Service Worker attempting to refresh access token...');
      const response = await fetch(`${apiUrl}/api/token/refresh/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ refresh: refreshToken })
      });

      if (!response.ok) {
        throw new Error('Refresh token invalid or expired');
      }

      const data = await response.json();
      const newAccessToken = data.access;
      
      await new Promise((resolve) => {
        chrome.storage.local.set({ accessToken: newAccessToken }, resolve);
      });
      
      console.log('[Auth] Service Worker access token refreshed successfully');
      return newAccessToken;
    } catch (e) {
      console.log('[Auth] Service Worker token refresh failed:', e);
      handleSessionExpiration();
      throw e;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

async function authenticatedFetch(url, options = {}) {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get(['accessToken', 'refreshToken', 'api_url'], async (result) => {
      const apiUrl = result.api_url || 'http://127.0.0.1:8000';
      const token = result.accessToken;
      const refreshToken = result.refreshToken;

      if (!options.headers) {
        options.headers = {};
      }
      if (token) {
        options.headers['Authorization'] = `Bearer ${token}`;
      }

      try {
        let response = await fetch(url, options);

        if (response.status === 401) {
          console.log('[Auth] Service Worker received 401 Unauthorized.');
          
          if (refreshToken) {
            try {
              const newToken = await refreshAccessToken(apiUrl, refreshToken);
              options.headers['Authorization'] = `Bearer ${newToken}`;
              response = await fetch(url, options);
              resolve(response);
            } catch (err) {
              reject(err);
            }
          } else {
            console.log('[Auth] Service Worker: No refresh token found.');
            handleSessionExpiration();
            reject(new Error('Session expired. Please log in again.'));
          }
        } else {
          resolve(response);
        }
      } catch (err) {
        reject(err);
      }
    });
  });
}

// Sync selection clipboard text to backend Django REST API
function handleCapturedCopy(content) {
  const now = Date.now();
  
  // Prevent duplicate transmissions occurring within 1000ms
  if (content === lastSyncedContent && (now - lastSyncedTime) < 1000) {
    console.log('[Multi-User Clipboard Service Worker] Duplicate copy event detected within 1s. Skipping backend dispatch.');
    return;
  }

  lastSyncedContent = content;
  lastSyncedTime = now;

  // Retrieve configurations and token from extension storage
  chrome.storage.local.get(['accessToken', 'api_url'], async (result) => {
    const token = result.accessToken;
    const apiUrl = result.api_url || 'http://127.0.0.1:8000';

    if (token) {
      console.log('[Clipboard] JWT found');
    } else {
      console.log('[Clipboard] JWT not found. User is logged out. Skipping API sync.');
      return;
    }

    try {
      console.log('[Clipboard] Sending API request');
      
      const response = await authenticatedFetch(`${apiUrl}/api/clipboard/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ content: content })
      });

      console.log(`[Clipboard] API response status: ${response.status}`);

      if (!response.ok) {
        throw new Error(`Server returned status code: ${response.status}`);
      }

      const data = await response.json();
      console.log('[Clipboard] Clipboard saved successfully');
    } catch (err) {
      console.log('[Clipboard] Error saving clipboard:', err.message || err);
    }
  });
}
