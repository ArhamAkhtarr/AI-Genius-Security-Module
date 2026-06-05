// In-memory application state
let state = {
  accessToken: null,
  user: null,
  isRefreshing: false,
  refreshQueue: []
};

// DOM Cache
const quickLoginCard = document.getElementById('quick-login-card');
const credentialsCard = document.getElementById('credentials-card');
const profileCard = document.getElementById('profile-card');
const profileEmail = document.getElementById('profile-email');
const profileRole = document.getElementById('profile-role');
const profileId = document.getElementById('profile-id');
const emailInput = document.getElementById('email-input');
const passwordInput = document.getElementById('password-input');
const loginForm = document.getElementById('login-form');
const accessTokenBox = document.getElementById('access-token-box');
const accessExpiryBadge = document.getElementById('access-expiry-badge');
const terminalConsole = document.getElementById('terminal-console');
const premiumPromptInput = document.getElementById('premium-prompt');
const toastContainer = document.getElementById('toast-container');

/**
 * Toast notification helper
 */
function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <span>${message}</span>
  `;
  toastContainer.appendChild(toast);
  
  // Remove after 4 seconds
  setTimeout(() => {
    toast.style.animation = 'slideIn 0.3s ease reverse forwards';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

/**
 * Logger helper for terminal console
 */
function logToConsole(direction, title, details = '', body = null, type = 'info') {
  const entry = document.createElement('div');
  entry.className = 'log-entry';
  
  const time = new Date().toLocaleTimeString();
  const dirClass = direction === 'INCOMING' ? 'in' : direction === 'OUTGOING' ? 'out' : '';
  
  let bodyHtml = '';
  if (body) {
    bodyHtml = `<div class="log-body ${type}">${JSON.stringify(body, null, 2)}</div>`;
  } else if (details) {
    bodyHtml = `<div class="log-body ${type}">${details}</div>`;
  }

  entry.innerHTML = `
    <div class="log-meta">
      <span class="log-time">[${time}]</span>
      <span class="log-direction ${dirClass}">${direction}</span>
      <span style="font-weight: 600; color: white;">${title}</span>
    </div>
    ${bodyHtml}
  `;
  
  terminalConsole.appendChild(entry);
  terminalConsole.scrollTop = terminalConsole.scrollHeight;
}

function clearConsole() {
  terminalConsole.innerHTML = '';
  logToConsole('SYSTEM', 'Console Cleared', 'HTTP & token lifecycle monitor active.');
}

/**
 * Update UI state based on session
 */
function updateUI() {
  if (state.accessToken && state.user) {
    // Logged in
    quickLoginCard.style.display = 'none';
    credentialsCard.style.display = 'none';
    profileCard.style.display = 'block';
    
    profileEmail.innerText = state.user.email;
    profileId.innerText = state.user.id;
    
    // Set role badge classes
    profileRole.innerText = state.user.role;
    profileRole.className = `role-badge ${state.user.role.toLowerCase()}`;
    
    // Update Access Token View
    accessTokenBox.innerText = state.accessToken;
    accessTokenBox.style.color = '#38bdf8';
    
    // Decode access token payload to show expiry info
    try {
      const payload = JSON.parse(atob(state.accessToken.split('.')[1]));
      const expDate = new Date(payload.exp * 1000);
      accessExpiryBadge.innerText = `Expires: ${expDate.toLocaleTimeString()}`;
      accessExpiryBadge.style.color = 'var(--success)';
    } catch (e) {
      accessExpiryBadge.innerText = 'Active (Custom)';
      accessExpiryBadge.style.color = 'var(--warning)';
    }
  } else {
    // Logged out
    quickLoginCard.style.display = 'block';
    credentialsCard.style.display = 'block';
    profileCard.style.display = 'none';
    
    // Reset forms
    emailInput.value = '';
    passwordInput.value = '';
    
    // Reset Access Token View
    accessTokenBox.innerText = 'None - User not logged in.';
    accessTokenBox.style.color = 'var(--text-secondary)';
    accessExpiryBadge.innerText = 'Inactive';
    accessExpiryBadge.style.color = 'var(--text-secondary)';
  }

  // Highlight active preset button if credentials match
  document.querySelectorAll('.demo-account-btn').forEach(btn => {
    const email = btn.querySelector('.account-role').innerText;
    if (state.user && state.user.email === email) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });
}

/**
 * Select a preloaded user from UI presets
 */
function selectDemoAccount(email, password) {
  emailInput.value = email;
  passwordInput.value = password;
  logToConsole('UI-EVENT', `Selected preset account: ${email}`, 'Auto-filling details and submitting login.');
  
  // Trigger form submit
  loginForm.dispatchEvent(new Event('submit'));
}

/**
 * Custom fetch client that handles Authorization header and intercept 401s for silent refresh
 */
async function apiRequest(url, options = {}) {
  // 1. Prepare options
  options.headers = options.headers || {};
  
  // 2. Attach Authorization: Bearer token if it exists
  if (state.accessToken) {
    options.headers['Authorization'] = `Bearer ${state.accessToken}`;
    logToConsole('OUTGOING', `${options.method || 'GET'} ${url}`, `Header: Authorization: Bearer ${state.accessToken.substring(0, 15)}...`);
  } else {
    logToConsole('OUTGOING', `${options.method || 'GET'} ${url}`, 'Header: No Authorization token attached.');
  }
  
  // Set default body content type if body is present
  if (options.body && typeof options.body === 'object') {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(options.body);
  }

  // Ensure cookies are sent with requests (important for Refresh Token cookie!)
  options.credentials = 'include';

  try {
    const response = await fetch(url, options);
    
    // Clone response so we can read body multiple times if needed
    const responseClone = response.clone();
    let body = null;
    try {
      body = await response.json();
    } catch (e) {
      body = await responseClone.text();
    }

    logToConsole('INCOMING', `Response from ${url}`, `Status: ${response.status} ${response.statusText}`, body, response.ok ? 'success' : 'error');

    // 3. Intercept expired token error (401 with code TOKEN_EXPIRED)
    if (response.status === 401 && body && body.code === 'TOKEN_EXPIRED') {
      logToConsole('TOKEN-EVENT', 'Access Token expired!', 'Initiating Silent Refresh workflow...');
      showToast('Access Token expired. Refreshing...', 'warning');

      // Execute refresh
      const refreshed = await performSilentRefresh();
      
      if (refreshed) {
        logToConsole('TOKEN-EVENT', 'Silent refresh succeeded! Retrying original request...', `Retrying: ${options.method || 'GET'} ${url}`);
        
        // Re-inject the new token into options
        options.headers['Authorization'] = `Bearer ${state.accessToken}`;
        
        // Re-stringify body if it was parsed as object
        if (options.body && typeof options.body === 'string') {
          // Keep as is, it's already stringified
        }

        // Retry original request
        const retryResponse = await fetch(url, options);
        let retryBody = null;
        try {
          retryBody = await retryResponse.json();
        } catch (e) {
          retryBody = await retryResponse.text();
        }
        
        logToConsole('INCOMING', `Retried Response from ${url}`, `Status: ${retryResponse.status} ${retryResponse.statusText}`, retryBody, retryResponse.ok ? 'success' : 'error');
        return { response: retryResponse, body: retryBody };
      } else {
        logToConsole('TOKEN-EVENT', 'Silent refresh failed. User session revoked.', 'Request aborted.');
        showToast('Session expired. Please login again.', 'error');
        clearSession();
        return { response, body };
      }
    }

    return { response, body };
  } catch (err) {
    logToConsole('INCOMING', `Network Error calling ${url}`, err.message, null, 'error');
    throw err;
  }
}

/**
 * Handle Silent Token Refresh
 */
async function performSilentRefresh() {
  if (state.isRefreshing) {
    // If refresh is already in progress, wait in queue
    return new Promise((resolve) => {
      state.refreshQueue.push(resolve);
    });
  }

  state.isRefreshing = true;
  logToConsole('OUTGOING', 'POST /api/auth/refresh', 'Reading refresh token from cookie and requesting new access token.');

  try {
    const res = await fetch('/api/auth/refresh', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      credentials: 'include' // Sends the HttpOnly cookie
    });

    const data = await res.json();
    
    if (res.ok && data.accessToken) {
      logToConsole('INCOMING', 'POST /api/auth/refresh Success', 'Received new short-lived Access Token.', data, 'success');
      state.accessToken = data.accessToken;
      
      // Update expiry details on state
      try {
        const payload = JSON.parse(atob(state.accessToken.split('.')[1]));
        state.user = {
          id: payload.id,
          email: payload.email,
          role: payload.role
        };
      } catch (e) {}

      updateUI();
      showToast('Access Token refreshed silently!', 'success');

      // Resolve queue
      state.refreshQueue.forEach(cb => cb(true));
      state.refreshQueue = [];
      state.isRefreshing = false;
      return true;
    } else {
      logToConsole('INCOMING', 'POST /api/auth/refresh Failed', 'No valid access token returned.', data, 'error');
      state.refreshQueue.forEach(cb => cb(false));
      state.refreshQueue = [];
      state.isRefreshing = false;
      return false;
    }
  } catch (error) {
    logToConsole('INCOMING', 'POST /api/auth/refresh Error', error.message, null, 'error');
    state.refreshQueue.forEach(cb => cb(false));
    state.refreshQueue = [];
    state.isRefreshing = false;
    return false;
  }
}

/**
 * Force manual refresh button action
 */
async function manualTokenRefresh() {
  logToConsole('UI-EVENT', 'Forcing manual token refresh...', 'Triggering /api/auth/refresh manually.');
  const success = await performSilentRefresh();
  if (success) {
    showToast('Manual token refresh successful!', 'success');
  } else {
    showToast('Manual token refresh failed. Session cleared.', 'error');
    clearSession();
  }
}

/**
 * Simulate Expired Access Token
 */
function simulateTokenExpiry() {
  if (!state.accessToken) {
    showToast('Please login first to simulate token expiry!', 'error');
    return;
  }

  // Create a valid JWT layout containing details but set "exp" to a date in the past (e.g. Year 2020)
  // Payload: { id: user.id, email: user.email, role: user.role, exp: 1577808900 }
  const payload = {
    id: state.user.id,
    email: state.user.email,
    role: state.user.role,
    exp: 1577808900 // Jan 01 2020
  };

  const header = { alg: "HS256", typ: "JWT" };
  const base64Header = btoa(JSON.stringify(header)).replace(/=/g, '');
  const base64Payload = btoa(JSON.stringify(payload)).replace(/=/g, '');
  
  // Re-inject a dummy expired token (signature doesn't matter because verify will check expiration first and crash with TokenExpiredError)
  state.accessToken = `${base64Header}.${base64Payload}.dummy_signature_expired_simulation`;

  logToConsole('UI-EVENT', 'Simulating Token Expiration', 'Access Token replaced in-memory with a structurally valid token expired in 2020. Watch what happens next time you click any AI model endpoint!');
  
  accessTokenBox.innerText = state.accessToken;
  accessTokenBox.style.color = 'var(--danger)';
  accessExpiryBadge.innerText = 'EXPIRED (Simulated)';
  accessExpiryBadge.style.color = 'var(--danger)';
  
  showToast('Access Token expired. Test an AI endpoint to see silent refresh!', 'warning');
}

/**
 * Clear in-memory state
 */
function clearSession() {
  state.accessToken = null;
  state.user = null;
  updateUI();
}

/**
 * Submit manual login
 */
loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const email = emailInput.value.trim();
  const password = passwordInput.value;
  
  if (!email || !password) return;

  logToConsole('UI-EVENT', 'Attempting Login', `Posting credentials for: ${email}`);

  try {
    const { response, body } = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { email, password }
    });

    if (response.ok && body.status === 'success') {
      state.accessToken = body.accessToken;
      state.user = body.user;
      
      updateUI();
      showToast('Logged in successfully!', 'success');
      logToConsole('SYSTEM', 'Authentication Completed', `Logged in as: ${state.user.email} (Role: ${state.user.role})`);
    } else {
      showToast(body.message || 'Login failed', 'error');
    }
  } catch (error) {
    showToast('Failed to connect to authentication server.', 'error');
  }
});

/**
 * Logout
 */
async function logoutUser() {
  logToConsole('UI-EVENT', 'Logging out...', 'Revoking session credentials...');
  
  try {
    const { response, body } = await apiRequest('/api/auth/logout', {
      method: 'POST'
    });

    if (response.ok) {
      showToast('Logged out successfully!', 'success');
    }
  } catch (e) {}

  clearSession();
  showToast('Session cleared.', 'info');
}

/**
 * AI Endpoint Test Handlers
 */
async function callFreeModel() {
  const result = await apiRequest('/api/ai/free-model', { method: 'GET' });
  if (result.response.ok) {
    showToast('Free Model output received!', 'success');
  } else {
    showToast(`Access Denied: ${result.body.message || result.response.status}`, 'error');
  }
}

async function callPremiumModel() {
  const prompt = premiumPromptInput.value.trim() || 'Create a futuristic code editor theme';
  const result = await apiRequest('/api/ai/premium-model', {
    method: 'POST',
    body: { prompt }
  });
  if (result.response.ok) {
    showToast('Premium Model output received!', 'success');
  } else {
    showToast(`Access Denied: ${result.body.message || result.response.status}`, 'error');
  }
}

async function callPurgeCache() {
  const result = await apiRequest('/api/ai/purge-cache', { method: 'DELETE' });
  if (result.response.ok) {
    showToast('Cache purged successfully!', 'success');
  } else {
    showToast(`Access Denied: ${result.body.message || result.response.status}`, 'error');
  }
}

// Perform initial profile load check on start (silent refresh)
window.addEventListener('DOMContentLoaded', async () => {
  logToConsole('SYSTEM', 'Client Initialized', 'Checking for active refresh token cookie...');
  const success = await performSilentRefresh();
  if (!success) {
    logToConsole('SYSTEM', 'Ready', 'No active session found. Please log in.');
  }
});
