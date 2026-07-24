document.addEventListener('DOMContentLoaded', () => {
  // DOM Elements
  const authStateEl = document.getElementById('auth-state');
  const loadingStateEl = document.getElementById('loading-state');
  const emptyStateEl = document.getElementById('empty-state');
  const errorStateEl = document.getElementById('error-state');
  const errorTextEl = document.getElementById('error-text');
  const itemsListEl = document.getElementById('items-list');
  const popupFooterEl = document.getElementById('popup-footer');

  // Login Form Elements
  const loginFormEl = document.getElementById('login-form');
  const usernameInputEl = document.getElementById('login-username');
  const passwordInputEl = document.getElementById('login-password');
  const loginBtnEl = document.getElementById('login-btn');
  const loginBtnTextEl = document.getElementById('login-btn-text');
  const loginSpinnerEl = document.getElementById('login-spinner');
  
  // Custom Error Alert Elements
  const loginErrorContainerEl = document.getElementById('login-error-container');
  const loginErrorTextEl = document.getElementById('login-error-text');

  // Password toggle & Create account buttons
  const togglePasswordBtnEl = document.getElementById('toggle-password-btn');
  const eyeIconEl = document.getElementById('eye-icon');
  const eyeOffIconEl = document.getElementById('eye-off-icon');
  const createAccountBtnEl = document.getElementById('create-account-btn');

  // Logout Button
  const logoutBtnEl = document.getElementById('logout-btn');

  function showState(state) {
    authStateEl.classList.add('hidden');
    loadingStateEl.classList.add('hidden');
    emptyStateEl.classList.add('hidden');
    errorStateEl.classList.add('hidden');
    itemsListEl.classList.add('hidden');
    popupFooterEl.classList.add('hidden');

    if (state === 'auth') {
      document.body.style.height = '430px';
      document.documentElement.style.height = '430px';
      authStateEl.classList.remove('hidden');
    } else {
      document.body.style.height = '520px';
      document.documentElement.style.height = '520px';
      if (state === 'loading') {
        loadingStateEl.classList.remove('hidden');
      } else if (state === 'empty') {
        emptyStateEl.classList.remove('hidden');
        popupFooterEl.classList.remove('hidden');
      } else if (state === 'error') {
        errorStateEl.classList.remove('hidden');
        popupFooterEl.classList.remove('hidden');
      } else if (state === 'list') {
        itemsListEl.classList.remove('hidden');
        popupFooterEl.classList.remove('hidden');
      }
    }
  }

  // Toggle password visibility
  if (togglePasswordBtnEl) {
    togglePasswordBtnEl.addEventListener('click', () => {
      const type = passwordInputEl.getAttribute('type') === 'password' ? 'text' : 'password';
      passwordInputEl.setAttribute('type', type);
      if (type === 'text') {
        eyeIconEl.classList.add('hidden');
        eyeOffIconEl.classList.remove('hidden');
      } else {
        eyeIconEl.classList.remove('hidden');
        eyeOffIconEl.classList.add('hidden');
      }
    });
  }

  // Redirect to web register page in a new tab
  if (createAccountBtnEl) {
    createAccountBtnEl.addEventListener('click', () => {
      chrome.storage.local.get(['app_url', 'api_url'], (result) => {
        let appUrl = result.app_url;
        if (!appUrl) {
          const apiUrl = result.api_url || 'http://127.0.0.1:8000';
          try {
            const url = new URL(apiUrl);
            if (url.port === '8000') {
              url.port = '3000';
              appUrl = url.origin;
            } else {
              appUrl = `${url.protocol}//${url.hostname}:3000`;
            }
          } catch (e) {
            appUrl = 'http://localhost:3000';
          }
        }
        const registerUrl = `${appUrl}/register`;
        chrome.tabs.create({ url: registerUrl });
      });
    });
  }

  let refreshPromise = null;

  function handleSessionExpiration() {
    chrome.storage.local.remove(['accessToken', 'refreshToken', 'user'], () => {
      showLoginError('Session expired. Please login again.');
      showState('auth');
    });
  }

  async function refreshAccessToken(apiUrl, refreshToken) {
    if (refreshPromise) {
      return refreshPromise;
    }

    refreshPromise = (async () => {
      try {
        console.log('[Auth] Attempting to refresh access token...');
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
        
        console.log('[Auth] Access token refreshed successfully');
        return newAccessToken;
      } catch (e) {
        console.log('[Auth] Token refresh failed:', e);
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
            console.log('[Auth] Received 401 Unauthorized.');
            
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
              console.log('[Auth] No refresh token found.');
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

  // Check auth state on launch
  checkAuthState();

  function checkAuthState() {
    chrome.storage.local.get(['accessToken'], (result) => {
      if (result.accessToken) {
        fetchClipboard();
      } else {
        showState('auth');
      }
    });
  }

  // Handle Login Form Submit
  loginFormEl.addEventListener('submit', (e) => {
    e.preventDefault();
    showLoginError('');
    
    const username = usernameInputEl.value.trim();
    const password = passwordInputEl.value;

    if (!username || !password) {
      showLoginError('Username and password are required');
      return;
    }

    // Disable login UI during fetching
    loginBtnEl.disabled = true;
    loginSpinnerEl.classList.remove('hidden');
    loginBtnTextEl.textContent = 'Signing in...';
    usernameInputEl.disabled = true;
    passwordInputEl.disabled = true;

    // Read configured base URL from storage
    chrome.storage.local.get(['api_url'], async (storageResult) => {
      const apiUrl = storageResult.api_url || 'http://127.0.0.1:8000';
      
      try {
        // POST login request
        const response = await fetch(`${apiUrl}/api/auth/login/`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ username, password }),
        });

        if (response.status === 401) {
          showLoginError('Invalid email or password');
          return;
        }

        if (response.status === 400) {
          try {
            const data = await response.json();
            if (data.non_field_errors) {
              showLoginError(data.non_field_errors[0]);
            } else if (data.detail) {
              showLoginError(data.detail);
            } else {
              showLoginError('Validation error. Please verify input.');
            }
          } catch (err) {
            showLoginError('Validation error. Please verify input.');
          }
          return;
        }

        if (!response.ok) {
          showLoginError('Something went wrong. Please try again.');
          return;
        }

        const tokenData = await response.json();
        
        // Fetch authenticated user profile details
        const profileResponse = await fetch(`${apiUrl}/api/auth/me/`, {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${tokenData.access}`,
          },
        });

        let userData = null;
        if (profileResponse.ok) {
          userData = await profileResponse.json();
        }

        // Save credentials inside Extension Local Storage
        chrome.storage.local.set({
          accessToken: tokenData.access,
          refreshToken: tokenData.refresh,
          user: userData,
        }, () => {
          // Clear input form
          usernameInputEl.value = '';
          passwordInputEl.value = '';
          
          // Fetch clipboard content
          fetchClipboard();
        });

      } catch (err) {
        console.error('Login connection error:', err);
        showLoginError('Unable to connect to the server. Please try again.');
      } finally {
        loginBtnEl.disabled = false;
        loginSpinnerEl.classList.add('hidden');
        loginBtnTextEl.textContent = 'Login';
        usernameInputEl.disabled = false;
        passwordInputEl.disabled = false;
      }
    });
  });

  // Handle Logout Button Click
  logoutBtnEl.addEventListener('click', () => {
    chrome.storage.local.remove(['accessToken', 'refreshToken', 'user'], () => {
      showLoginError('');
      showState('auth');
    });
  });

  function showLoginError(msg) {
    if (msg) {
      loginErrorTextEl.textContent = msg;
      loginErrorContainerEl.classList.remove('hidden');
    } else {
      loginErrorTextEl.textContent = '';
      loginErrorContainerEl.classList.add('hidden');
    }
  }

  // Fetch Clipboard list using token
  async function fetchClipboard() {
    showState('loading');
    errorTextEl.textContent = '';

    try {
      chrome.storage.local.get(['api_url'], async (result) => {
        const apiUrl = result.api_url || 'http://127.0.0.1:8000';
        try {
          const response = await authenticatedFetch(`${apiUrl}/api/clipboard/`, {
            method: 'GET',
            headers: {
              'Content-Type': 'application/json',
            },
          });

          if (!response.ok) {
            throw new Error(`Server returned ${response.status}`);
          }

          const items = await response.json();
          if (!items || items.length === 0) {
            showState('empty');
            return;
          }

          renderItems(items);
          showState('list');
        } catch (err) {
          console.error('Fetch clipboard error:', err);
          errorTextEl.textContent = 'Unable to connect to server';
          showState('error');
        }
      });
    } catch (err) {
      console.error('Outer Fetch clipboard error:', err);
      errorTextEl.textContent = 'Unable to connect to server';
      showState('error');
    }
  }

  // Share Modal DOM Elements
  const shareModalEl = document.getElementById('share-modal');
  const closeShareModalBtnEl = document.getElementById('close-share-modal-btn');
  const shareModalPreviewTextEl = document.getElementById('share-modal-preview-text');
  const shareModalErrorEl = document.getElementById('share-modal-error');
  const shareModalSuccessEl = document.getElementById('share-modal-success');
  const shareModalSearchInputEl = document.getElementById('share-modal-search-input');
  const shareModalSearchSpinnerEl = document.getElementById('share-modal-search-spinner');
  const shareModalSearchResultsSectionEl = document.getElementById('share-modal-search-results-section');
  const shareModalSearchResultsListEl = document.getElementById('share-modal-search-results-list');
  const shareModalActiveSharesListEl = document.getElementById('share-modal-active-shares-list');

  let currentShareItem = null;
  let activeShares = [];
  let searchResults = [];
  let searchTimeout = null;

  function renderItems(items) {
    itemsListEl.innerHTML = '';
    
    items.forEach((item) => {
      const card = document.createElement('div');
      card.className = 'bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col gap-3 transition-all duration-200 hover:border-slate-700 hover:shadow-lg relative';

      // Detect if content looks like code
      const isCode = item.content.includes('\n') && 
        (item.content.includes('def ') || 
         item.content.includes('import ') || 
         item.content.includes('const ') || 
         item.content.includes('let ') || 
         item.content.includes('{') || 
         item.content.includes('class '));

      const contentDiv = document.createElement('div');
      if (isCode) {
        contentDiv.className = 'text-[10px] font-mono bg-slate-950 p-3 rounded-lg border border-slate-850 text-cyan-200 overflow-x-auto break-all whitespace-pre max-h-[120px] scrollbar-thin';
      } else {
        contentDiv.className = 'text-xs text-slate-300 leading-relaxed break-all whitespace-pre-wrap max-h-[120px] overflow-y-auto scrollbar-thin';
      }
      contentDiv.textContent = item.content;
      card.appendChild(contentDiv);

      const footer = document.createElement('div');
      footer.className = 'flex items-center justify-between border-t border-slate-850 pt-2.5';

      const meta = document.createElement('span');
      meta.className = 'text-[10px] text-slate-500';
      meta.textContent = formatDate(item.created_at || item.updated_at);
      footer.appendChild(meta);

      const actionGroup = document.createElement('div');
      actionGroup.className = 'flex items-center gap-1.5';

      const copyBtn = document.createElement('button');
      copyBtn.className = 'bg-indigo-600 hover:bg-indigo-500 text-white px-3.5 py-1.5 rounded-xl text-[10px] font-semibold flex items-center gap-1.5 transition-all active:scale-[0.97] shadow-md shadow-indigo-600/10 cursor-pointer';
      copyBtn.innerHTML = `
        <svg style="width:12px;height:12px" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
          <path stroke-linecap="round" stroke-linejoin="round" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2" />
        </svg>
        <span>Copy</span>
      `;

      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(item.content);
          copyBtn.classList.remove('bg-indigo-600', 'hover:bg-indigo-500');
          copyBtn.classList.add('bg-emerald-500');
          copyBtn.querySelector('span').textContent = 'Copied!';
          setTimeout(() => {
            copyBtn.classList.remove('bg-emerald-500');
            copyBtn.classList.add('bg-indigo-600', 'hover:bg-indigo-500');
            copyBtn.querySelector('span').textContent = 'Copy';
          }, 1500);
        } catch (err) {
          console.error('Failed to copy text:', err);
        }
      });
      actionGroup.appendChild(copyBtn);

      const shareBtn = document.createElement('button');
      shareBtn.className = 'share-btn-custom';
      shareBtn.innerHTML = `
        <svg style="width:12px;height:12px" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
          <path stroke-linecap="round" stroke-linejoin="round" d="M7.217 10.907a2.25 2.25 0 100 2.186m0-2.186l5.302-2.548a2.25 2.25 0 10.457-1.027l-5.302 2.548m1.34 2.252l5.302 2.548a2.25 2.25 0 10.457-1.027l-5.302-2.548" />
        </svg>
        <span>Share</span>
      `;
      shareBtn.title = 'Share Snippet';
      shareBtn.addEventListener('click', () => {
        openShareModal(item);
      });
      actionGroup.appendChild(shareBtn);

      const deleteBtn = document.createElement('button');
      deleteBtn.className = 'delete-btn-custom';
      deleteBtn.innerHTML = `
        <svg style="width:12px;height:12px" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
          <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
      `;
      deleteBtn.title = 'Delete Snippet';
      deleteBtn.addEventListener('click', () => {
        if (confirm('Are you sure you want to delete this snippet?')) {
          deleteClipboardItem(item.id, card);
        }
      });
      actionGroup.appendChild(deleteBtn);

      footer.appendChild(actionGroup);
      card.appendChild(footer);
      itemsListEl.appendChild(card);
    });
  }

  async function deleteClipboardItem(itemId, card) {
    chrome.storage.local.get(['api_url'], async (result) => {
      const apiUrl = result.api_url || 'http://127.0.0.1:8000';
      try {
        const response = await authenticatedFetch(`${apiUrl}/api/clipboard/${itemId}/`, {
          method: 'DELETE',
        });
        
        if (!response.ok) {
          throw new Error('Failed to delete item from server.');
        }
        
        card.style.opacity = '0';
        card.style.transform = 'scale(0.95)';
        card.style.transition = 'all 0.2s ease-out';
        setTimeout(() => {
          card.remove();
          if (itemsListEl.children.length === 0) {
            showState('empty');
          }
        }, 200);
      } catch (err) {
        console.log(err);
        alert(err.message || 'Failed to delete snippet.');
      }
    });
  }

  function openShareModal(item) {
    currentShareItem = item;
    shareModalPreviewTextEl.textContent = item.content;
    
    // Clear state
    shareModalSearchInputEl.value = '';
    hideShareAlerts();
    shareModalSearchResultsSectionEl.classList.add('hidden');
    shareModalSearchResultsListEl.innerHTML = '';
    shareModalActiveSharesListEl.innerHTML = '<p class="text-[10px] text-slate-500 py-1">Loading shares...</p>';
    
    shareModalEl.classList.remove('hidden');
    
    fetchItemShares(item.id);
  }

  async function fetchItemShares(itemId) {
    chrome.storage.local.get(['api_url'], async (result) => {
      const apiUrl = result.api_url || 'http://127.0.0.1:8000';
      try {
        const response = await authenticatedFetch(`${apiUrl}/api/sharing/items/?item=${itemId}`, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          }
        });
        if (!response.ok) {
          throw new Error('Failed to load active shares.');
        }
        activeShares = await response.json();
        renderActiveShares();
      } catch (err) {
        console.error(err);
        shareModalActiveSharesListEl.innerHTML = '<p class="text-[10px] text-red-400 py-1">Failed to load active shares.</p>';
      }
    });
  }

  function renderActiveShares() {
    shareModalActiveSharesListEl.innerHTML = '';
    if (!activeShares || activeShares.length === 0) {
      shareModalActiveSharesListEl.innerHTML = '<p class="text-[10px] text-slate-500 py-2 text-center">This snippet is not shared with anyone yet.</p>';
      return;
    }
    
    activeShares.forEach((share) => {
      const row = document.createElement('div');
      row.className = 'share-modal-row';
      row.innerHTML = `
        <div class="share-modal-row-info">
          <span class="share-modal-row-username">@${share.shared_with.username}</span>
          <span class="share-modal-row-email">${share.shared_with.email || ''}</span>
        </div>
        <button class="share-modal-row-btn revoke">Revoke</button>
      `;
      row.querySelector('.revoke').addEventListener('click', () => {
        revokeItemShare(share.id, share.shared_with.username);
      });
      shareModalActiveSharesListEl.appendChild(row);
    });
  }

  async function revokeItemShare(shareId, username) {
    if (!confirm(`Are you sure you want to revoke sharing access for @${username}?`)) {
      return;
    }
    hideShareAlerts();
    chrome.storage.local.get(['api_url'], async (result) => {
      const apiUrl = result.api_url || 'http://127.0.0.1:8000';
      try {
        const response = await authenticatedFetch(`${apiUrl}/api/sharing/items/${shareId}/`, {
          method: 'DELETE',
        });
        if (!response.ok) {
          throw new Error('Failed to revoke access.');
        }
        showShareSuccess(`Access revoked for @${username}.`);
        activeShares = activeShares.filter((s) => s.id !== shareId);
        renderActiveShares();
        renderSearchResults();
      } catch (err) {
        showShareError(err.message || 'Failed to revoke access.');
      }
    });
  }

  shareModalSearchInputEl.addEventListener('input', (e) => {
    const query = e.target.value.trim();
    clearTimeout(searchTimeout);
    if (query.length < 2) {
      shareModalSearchResultsSectionEl.classList.add('hidden');
      shareModalSearchResultsListEl.innerHTML = '';
      return;
    }
    
    searchTimeout = setTimeout(() => {
      performUserSearch(query);
    }, 300);
  });

  async function performUserSearch(query) {
    shareModalSearchSpinnerEl.classList.remove('hidden');
    hideShareAlerts();
    chrome.storage.local.get(['api_url'], async (result) => {
      const apiUrl = result.api_url || 'http://127.0.0.1:8000';
      try {
        const response = await authenticatedFetch(`${apiUrl}/api/users/search/?search=${encodeURIComponent(query)}`, {
          method: 'GET',
        });
        shareModalSearchSpinnerEl.classList.add('hidden');
        if (!response.ok) {
          throw new Error('Search failed.');
        }
        searchResults = await response.json();
        renderSearchResults();
      } catch (err) {
        shareModalSearchSpinnerEl.classList.add('hidden');
        console.error(err);
        showShareError('Search failed. Please try again.');
      }
    });
  }

  function renderSearchResults() {
    shareModalSearchResultsListEl.innerHTML = '';
    if (!searchResults || searchResults.length === 0) {
      shareModalSearchResultsListEl.innerHTML = '<p class="text-[10px] text-slate-500 py-2 text-center">No users found</p>';
      shareModalSearchResultsSectionEl.classList.remove('hidden');
      return;
    }
    
    searchResults.forEach((user) => {
      const alreadyShared = activeShares.some((s) => s.shared_with.id === user.id);
      const row = document.createElement('div');
      row.className = 'share-modal-row';
      row.innerHTML = `
        <div class="share-modal-row-info">
          <span class="share-modal-row-username">@${user.username}</span>
          <span class="share-modal-row-email">${user.email}</span>
        </div>
        <button class="share-modal-row-btn ${alreadyShared ? 'shared' : 'share'}" ${alreadyShared ? 'disabled' : ''}>
          ${alreadyShared ? 'Shared ✓' : 'Share'}
        </button>
      `;
      if (!alreadyShared) {
        row.querySelector('.share').addEventListener('click', () => {
          shareItemWithUser(user.id, user.username);
        });
      }
      shareModalSearchResultsListEl.appendChild(row);
    });
    shareModalSearchResultsSectionEl.classList.remove('hidden');
  }

  async function shareItemWithUser(userId, username) {
    hideShareAlerts();
    chrome.storage.local.get(['api_url'], async (result) => {
      const apiUrl = result.api_url || 'http://127.0.0.1:8000';
      try {
        const response = await authenticatedFetch(`${apiUrl}/api/sharing/items/`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ item: currentShareItem.id, shared_with: userId })
        });
        
        if (!response.ok) {
          try {
            const data = await response.json();
            throw new Error(data.error || 'Failed to share snippet.');
          } catch (e) {
            throw new Error(e.message || 'Failed to share snippet.');
          }
        }
        
        const newShare = await response.json();
        showShareSuccess(`Shared successfully with @${username}!`);
        activeShares.unshift(newShare);
        renderActiveShares();
        renderSearchResults();
      } catch (err) {
        showShareError(err.message || 'Failed to share snippet.');
      }
    });
  }

  function showShareError(msg) {
    shareModalErrorEl.textContent = msg;
    shareModalErrorEl.classList.remove('hidden');
    shareModalSuccessEl.classList.add('hidden');
  }
  
  function showShareSuccess(msg) {
    shareModalSuccessEl.textContent = msg;
    shareModalSuccessEl.classList.remove('hidden');
    shareModalErrorEl.classList.add('hidden');
    setTimeout(() => {
      shareModalSuccessEl.classList.add('hidden');
    }, 3000);
  }
  
  function hideShareAlerts() {
    shareModalErrorEl.classList.add('hidden');
    shareModalSuccessEl.classList.add('hidden');
  }

  closeShareModalBtnEl.addEventListener('click', () => {
    shareModalEl.classList.add('hidden');
    currentShareItem = null;
  });

  function formatDate(dateStr) {
    if (!dateStr) return '';
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch (e) {
      return '';
    }
  }
});
