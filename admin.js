document.addEventListener('DOMContentLoaded', () => {
    if (checkAccess(['SYSTEM_ADMIN', 'EVENT_ORGANIZER'])) {
        setupNavigation();
        
        // Hide user-related controls if not SYSTEM_ADMIN
        if (!hasRole('SYSTEM_ADMIN')) {
            const userCreationPanel = document.getElementById('user-creation-panel');
            const userRegistrySection = document.getElementById('user-registry-section');
            if (userCreationPanel) userCreationPanel.style.display = 'none';
            if (userRegistrySection) userRegistrySection.style.display = 'none';
            
            // Adjust grid layout on parent container to 1 column if user creation is hidden
            const formsGrid = document.querySelector('.main-content > .grid.grid-cols-2');
            if (formsGrid) {
                formsGrid.style.gridTemplateColumns = '1fr';
            }
        }

        refreshDashboard();

        document.getElementById('create-event-form').addEventListener('submit', handleCreateEvent);
        if (hasRole('SYSTEM_ADMIN')) {
            document.getElementById('create-user-form').addEventListener('submit', handleCreateUser);
        }
    }
});

async function refreshDashboard() {
    loadStats();
    if (hasRole('SYSTEM_ADMIN')) {
        loadUsersList();
    }
}

async function loadStats() {
    try {
        const stats = await apiRequest('/api/analytics/summary');
        document.getElementById('stat-events').textContent = stats.totalEvents || 0;
        document.getElementById('stat-users').textContent = stats.totalUsers || 0;
        document.getElementById('stat-tickets').textContent = stats.totalTickets || 0;
    } catch (error) {
        console.error('Failed to load stats:', error);
    }
}

async function loadUsersList() {
    const tableBody = document.getElementById('users-table-body');
    tableBody.innerHTML = '<tr><td colspan="5" style="text-align:center;">Loading user profiles...</td></tr>';

    try {
        const users = await apiRequest('/api/users/all');
        tableBody.innerHTML = '';

        if (users.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="5" style="text-align:center; color:var(--text-secondary);">No system users found.</td></tr>';
            return;
        }

        users.forEach(u => {
            const row = document.createElement('tr');
            
            const roleBadgeClass = u.role === 'ROLE_SYSTEM_ADMIN' ? 'badge-danger' : 
                                  u.role === 'ROLE_EVENT_ORGANIZER' ? 'badge-warning' : 
                                  u.role === 'ROLE_GATE_CONTROLLER' ? 'badge-info' : 'badge-success';

            row.innerHTML = `
                <td><strong>${u.id}</strong></td>
                <td>${u.fullName}</td>
                <td>${u.email}</td>
                <td><span class="badge ${roleBadgeClass}">${u.role.replace('ROLE_', '')}</span></td>
                <td>
                    <button class="btn btn-danger" style="padding:0.4rem 0.8rem; font-size:0.8rem; margin:0;" onclick="deleteUserProfile(${u.id})">
                        Delete Account
                    </button>
                </td>
            `;
            tableBody.appendChild(row);
        });

    } catch (error) {
        tableBody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:var(--danger-color);">Error loading users: ${error.message}</td></tr>`;
    }
}

async function handleCreateEvent(e) {
    e.preventDefault();
    const errorDiv = document.getElementById('event-error');
    const successDiv = document.getElementById('event-success');
    errorDiv.style.display = 'none';
    successDiv.style.display = 'none';

    const title = document.getElementById('event-title').value.trim();
    const venue = document.getElementById('event-venue').value.trim();
    const startTimeStr = document.getElementById('event-time').value;
    const status = document.getElementById('event-status').value;

    const vipPrice = parseFloat(document.getElementById('event-vip-price').value);
    const vipCapacity = parseInt(document.getElementById('event-vip-capacity').value, 10);
    const regularPrice = parseFloat(document.getElementById('event-regular-price').value);
    const regularCapacity = parseInt(document.getElementById('event-regular-capacity').value, 10);

    if (!startTimeStr) {
        errorDiv.textContent = 'Please specify event date and time.';
        errorDiv.style.display = 'block';
        return;
    }

    try {
        // Use local date-time string directly to preserve timezone-independent wall-clock time
        const startTime = startTimeStr;

        await apiRequest('/api/events', 'POST', {
            title,
            venue,
            startTime,
            status,
            vipPrice,
            vipCapacity,
            regularPrice,
            regularCapacity
        });

        successDiv.textContent = 'Event registered successfully!';
        successDiv.style.display = 'block';
        document.getElementById('create-event-form').reset();
        
        refreshDashboard();
    } catch (error) {
        errorDiv.textContent = error.message || 'Failed to register event.';
        errorDiv.style.display = 'block';
    }
}

async function handleCreateUser(e) {
    e.preventDefault();
    const errorDiv = document.getElementById('user-error');
    const successDiv = document.getElementById('user-success');
    errorDiv.style.display = 'none';
    successDiv.style.display = 'none';

    const email = document.getElementById('user-email').value.trim();
    const fullName = document.getElementById('user-name').value.trim();
    const role = document.getElementById('user-role').value;

    try {
        await apiRequest('/api/users/create', 'POST', {
            email,
            fullName,
            role
        });

        successDiv.textContent = `Account created successfully with default password 'defaultpassword'!`;
        successDiv.style.display = 'block';
        document.getElementById('create-user-form').reset();
        
        refreshDashboard();
    } catch (error) {
        errorDiv.textContent = error.message || 'Failed to create user account profile.';
        errorDiv.style.display = 'block';
    }
}

async function deleteUserProfile(userId) {
    if (confirm(`Are you sure you want to delete user account with ID ${userId}? This action is permanent.`)) {
        try {
            await apiRequest(`/api/users/${userId}`, 'DELETE');
            alert('User profile deleted successfully.');
            refreshDashboard();
        } catch (error) {
            alert(`Failed to delete profile: ${error.message}`);
        }
    }
}
