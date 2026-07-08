document.addEventListener('DOMContentLoaded', () => {
    // If already authenticated, redirect to events page
    if (isAuthenticated()) {
        window.location.href = 'events.html';
        return;
    }

    const loginForm = document.getElementById('login-form');
    const errorMessage = document.getElementById('error-message');

    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        errorMessage.style.display = 'none';
        
        const email = document.getElementById('email').value.trim();
        const password = document.getElementById('password').value;

        try {
            const response = await apiRequest('/api/auth/login', 'POST', { email, password });
            
            if (response.token) {
                setToken(response.token);
                setUser({
                    id: response.id,
                    email: response.email,
                    fullName: response.fullName,
                    role: response.role
                });
                
                // Redirect based on roles for better accessibility
                if (hasRole('GATE_CONTROLLER')) {
                    window.location.href = 'scanner.html';
                } else if (hasRole('SYSTEM_ADMIN')) {
                    window.location.href = 'admin.html';
                } else {
                    window.location.href = 'events.html';
                }
            } else {
                throw new Error('Authentication failed: missing token.');
            }
        } catch (error) {
            errorMessage.textContent = error.message || 'Login failed. Please check your credentials.';
            errorMessage.style.display = 'block';
        }
    });
});
