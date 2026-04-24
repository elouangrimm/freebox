const elements = {
    baseUrl: document.getElementById('base-url'),
    appId: document.getElementById('app-id'),
    appName: document.getElementById('app-name'),
    authStatus: document.getElementById('auth-status'),
    btnAuthorize: document.getElementById('btn-authorize'),
    btnTrack: document.getElementById('btn-track'),
    btnLogin: document.getElementById('btn-login'),
    btnLogout: document.getElementById('btn-logout'),
    btnClearStorage: document.getElementById('btn-clear-storage'),
    consoleOutput: document.getElementById('console-output'),
    endpointButtons: document.querySelectorAll('.endpoint-grid button')
};

const STATE_KEY = 'freebox_client_state';
let appState = {
    appId: elements.appId.value,
    appName: elements.appName.value,
    appToken: null,
    trackId: null,
    sessionToken: null,
    challenge: null,
    status: 'unknown'
};

function log(message, data = null) {
    const timestamp = new Date().toLocaleTimeString();
    let text = `[${timestamp}] ${message}\n`;
    if (data) {
        text += JSON.stringify(data, null, 4) + '\n';
    }
    text += '-'.repeat(80) + '\n';
    elements.consoleOutput.textContent = text + elements.consoleOutput.textContent;
}

function updateUI() {
    elements.appId.value = appState.appId;
    elements.appName.value = appState.appName;
    
    if (appState.sessionToken) {
        elements.authStatus.textContent = 'Status: Logged In';
        elements.authStatus.className = 'status-indicator granted';
    } else if (appState.appToken) {
        elements.authStatus.textContent = `Status: Token saved (${appState.status})`;
        elements.authStatus.className = `status-indicator ${appState.status === 'granted' ? 'granted' : 'pending'}`;
    } else {
        elements.authStatus.textContent = 'Status: Not configured';
        elements.authStatus.className = 'status-indicator';
    }
}

function saveState() {
    appState.appId = elements.appId.value;
    appState.appName = elements.appName.value;
    localStorage.setItem(STATE_KEY, JSON.stringify(appState));
    updateUI();
}

function loadState() {
    const saved = localStorage.getItem(STATE_KEY);
    if (saved) {
        try {
            appState = { ...appState, ...JSON.parse(saved) };
            log('Loaded state from local storage');
        } catch (e) {
            log('Error loading state', e);
        }
    }
    updateUI();
}

async function fetchApi(path, options = {}) {
    const baseUrl = elements.baseUrl.value.replace(/\/$/, "");
    const url = baseUrl + path;
    
    const headers = {
        'Accept': 'application/json',
        'Content-Type': 'application/json'
    };
    
    if (appState.sessionToken) {
        headers['X-Fbx-App-Auth'] = appState.sessionToken;
    }
    
    try {
        log(`==> ${options.method || 'GET'} ${url}`);
        const response = await fetch(url, { cache: 'no-store', ...options, headers });
        const data = await response.json();
        
        log(`<== ${response.status} ${response.statusText}`, data);
        return data;
    } catch (err) {
        log(`API Error: ${err.message}`);
        throw err;
    }
}

async function hmacSha1(keyString, messageString) {
    const enc = new TextEncoder();
    const key = enc.encode(keyString);
    const message = enc.encode(messageString);
    
    const cryptoKey = await crypto.subtle.importKey(
        'raw', key,
        { name: 'HMAC', hash: 'SHA-1' },
        false, ['sign']
    );
    
    const signature = await crypto.subtle.sign('HMAC', cryptoKey, message);
    const hashArray = Array.from(new Uint8Array(signature));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

async function authorizeApp() {
    appState.appId = elements.appId.value;
    appState.appName = elements.appName.value;
    
    const payload = {
        app_id: appState.appId,
        app_name: appState.appName,
        app_version: '1.0.0',
        device_name: 'Browser Test Client'
    };
    
    const res = await fetchApi('/login/authorize/', {
        method: 'POST',
        body: JSON.stringify(payload)
    });
    
    if (res && res.success) {
        appState.appToken = res.result.app_token;
        appState.trackId = res.result.track_id;
        appState.status = 'pending';
        saveState();
        log('Authorization requested. PLEASE GO TO YOUR FREEBOX AND ACCEPT THE REQUEST.');
    }
}

async function trackAuth() {
    if (!appState.trackId) {
        return log('No track_id found. Please Authorize App first.');
    }
    
    const res = await fetchApi(`/login/authorize/${appState.trackId}`);
    if (res && res.success) {
        appState.status = res.result.status;
        appState.challenge = res.result.challenge;
        saveState();
        
        if (appState.status === 'granted') {
            log('Authorization granted! You can now login.');
        } else if (appState.status === 'pending') {
            log('Still pending. Please accept on the Freebox LCD.');
        }
    }
}

async function login() {
    if (!appState.appToken) {
        return log('No app_token found. Please authorize first.');
    }
    
    const loginRes = await fetchApi('/login/');
    if (!loginRes || !loginRes.success) return;
    
    const challenge = loginRes.result.challenge;
    const password = await hmacSha1(appState.appToken, challenge);
    
    const sessionRes = await fetchApi('/login/session/', {
        method: 'POST',
        body: JSON.stringify({
            app_id: appState.appId,
            password: password
        })
    });
    
    if (sessionRes && sessionRes.success) {
        appState.sessionToken = sessionRes.result.session_token;
        saveState();
        log('Session successfully opened!');
    }
}

async function logout() {
    if (!appState.sessionToken) {
        return log('No active session.');
    }
    
    const res = await fetchApi('/login/logout/', { method: 'POST' });
    if (res && res.success) {
        appState.sessionToken = null;
        saveState();
        log('Logged out successfully.');
    }
}

elements.btnAuthorize.addEventListener('click', authorizeApp);
elements.btnTrack.addEventListener('click', trackAuth);
elements.btnLogin.addEventListener('click', login);
elements.btnLogout.addEventListener('click', logout);
elements.btnClearStorage.addEventListener('click', () => {
    localStorage.removeItem(STATE_KEY);
    appState = {
        appId: elements.appId.value,
        appName: elements.appName.value,
        appToken: null,
        trackId: null,
        sessionToken: null,
        challenge: null,
        status: 'unknown'
    };
    updateUI();
    log('Storage cleared.');
});

elements.endpointButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        const path = btn.getAttribute('data-endpoint');
        fetchApi(path);
    });
});

document.addEventListener('DOMContentLoaded', () => {
    elements.appId.addEventListener('change', saveState);
    elements.appName.addEventListener('change', saveState);
    
    loadState();
    log('Freebox API Test Client Initialized.');
});