const API_BASE = 'https://titckettally-backend.onrender.com';

// Token and User session helpers
function getToken() {
    return localStorage.getItem('jwt_token');
}

function setToken(token) {
    localStorage.setItem('jwt_token', token);
}

function getUser() {
    const userStr = localStorage.getItem('user_info');
    return userStr ? JSON.parse(userStr) : null;
}

function setUser(user) {
    localStorage.setItem('user_info', JSON.stringify(user));
}

function logout() {
    localStorage.removeItem('jwt_token');
    localStorage.removeItem('user_info');
    window.location.href = 'index.html';
}

function isAuthenticated() {
    return !!getToken();
}

function hasRole(role) {
    const user = getUser();
    if (!user) return false;
    // Handle both "ROLE_ROLE_NAME" and "ROLE_NAME" formats
    const userRole = user.role.toUpperCase();
    const targetRole = role.toUpperCase();
    return userRole === targetRole || userRole === `ROLE_${targetRole}` || `ROLE_${userRole}` === targetRole;
}

// Global API Request handler
async function apiRequest(endpoint, method = 'GET', data = null, searchParams = null) {
    let url = `${API_BASE}${endpoint}`;
    if (searchParams) {
        const query = new URLSearchParams(searchParams).toString();
        url += `?${query}`;
    }

    const headers = {};
    const token = getToken();
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }
    if (data && !(data instanceof FormData)) {
        headers['Content-Type'] = 'application/json';
    }

    const options = {
        method,
        headers,
    };

    if (data) {
        options.body = data instanceof FormData ? data : JSON.stringify(data);
    }

    try {
        const response = await fetch(url, options);
        if (response.status === 401 || response.status === 403) {
            // Handle expired/invalid session
            if (endpoint !== '/api/auth/login') {
                console.warn('Unauthorized request. Redirecting to login.');
                logout();
                throw new Error('Session expired. Please log in again.');
            }
        }

        // Handle 204 No Content
        if (response.status === 204) {
            return { success: true };
        }

        const text = await response.text();
        let result;
        try {
            result = text ? JSON.parse(text) : {};
        } catch (e) {
            result = text;
        }

        if (!response.ok) {
            // Format standard backend errors
            if (result && typeof result === 'object' && result.message) {
                throw new Error(result.message);
            } else if (result && typeof result === 'object') {
                // validation errors mapping
                const messages = Object.entries(result).map(([field, msg]) => `${field}: ${msg}`).join(', ');
                throw new Error(messages || 'Validation failed');
            }
            throw new Error(text || `Request failed with status ${response.status}`);
        }

        return result;
    } catch (error) {
        console.error(`API Error on ${method} ${endpoint}:`, error);
        throw error;
    }
}

// Redirect if user does not meet authorization criteria
function checkAccess(allowedRoles = null) {
    if (!isAuthenticated()) {
        window.location.href = 'index.html';
        return false;
    }

    if (allowedRoles) {
        const hasAnyAllowedRole = allowedRoles.some(role => hasRole(role));
        if (!hasAnyAllowedRole) {
            alert('Access Denied: You do not have permission to view this page.');
            window.location.href = 'events.html';
            return false;
        }
    }
    return true;
}

// Shared dynamic layout functions
function setupNavigation() {
    const navContainer = document.getElementById('sidebar-nav');
    if (!navContainer) return;

    const user = getUser();
    const isLogged = isAuthenticated();

    let navHtml = `
        <div class="brand">
            <span class="logo-icon">🎟️</span>
            <h2>TicketTally</h2>
        </div>
        <ul class="nav-links">
            <li><a href="events.html" id="nav-home">🏠 Explore Events</a></li>
    `;

    if (isLogged) {
        if (hasRole('TICKET_HOLDER') || hasRole('SYSTEM_ADMIN')) {
            navHtml += `<li><a href="tickets.html" id="nav-tickets">🎫 My Tickets</a></li>`;
        }
        if (hasRole('GATE_CONTROLLER') || hasRole('SYSTEM_ADMIN')) {
            navHtml += `<li><a href="scanner.html" id="nav-scanner">🎛️ Gate Scanner</a></li>`;
        }
        if (hasRole('SYSTEM_ADMIN') || hasRole('EVENT_ORGANIZER')) {
            navHtml += `<li><a href="reports.html" id="nav-reports">📊 Reports</a></li>`;
        }
        if (hasRole('SYSTEM_ADMIN') || hasRole('EVENT_ORGANIZER')) {
            navHtml += `<li><a href="admin.html" id="nav-admin">🛡️ Admin Console</a></li>`;
        }
    }

    navHtml += `</ul>`;

    // Auth status indicator at the bottom
    navHtml += `
        <div class="nav-footer">
            ${isLogged ? `
                <div class="user-badge">
                    <div class="avatar">${user.fullName ? user.fullName[0].toUpperCase() : 'U'}</div>
                    <div class="user-details">
                        <span class="user-name">${user.fullName || 'User'}</span>
                        <span class="user-role">${user.role.replace('ROLE_', '')}</span>
                    </div>
                </div>
                <button onclick="logout()" class="btn-logout">Logout ↩</button>
            ` : `
                <a href="index.html" class="btn-login-nav">Login 👤</a>
            `}
        </div>
    `;

    navContainer.innerHTML = navHtml;

    // Highlight current page active link
    const currentPath = window.location.pathname.split('/').pop() || 'events.html';
    const navIds = {
        'events.html': 'nav-home',
        'tickets.html': 'nav-tickets',
        'scanner.html': 'nav-scanner',
        'reports.html': 'nav-reports',
        'admin.html': 'nav-admin'
    };
    const activeId = navIds[currentPath];
    if (activeId) {
        const activeLink = document.getElementById(activeId);
        if (activeLink) activeLink.classList.add('active');
    }
}
