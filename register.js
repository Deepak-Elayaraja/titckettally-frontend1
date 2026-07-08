document.addEventListener('DOMContentLoaded', () => {
    if (isAuthenticated()) {
        window.location.href = 'events.html';
        return;
    }

    const registerForm = document.getElementById('register-form');
    const errorMessage = document.getElementById('error-message');
    const successMessage = document.getElementById('success-message');

    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        errorMessage.style.display = 'none';
        successMessage.style.display = 'none';

        const fullName = document.getElementById('fullName').value.trim();
        const email = document.getElementById('email').value.trim();
        const password = document.getElementById('password').value;
        const role = document.getElementById('role').value;

        try {
            await apiRequest('/api/auth/register', 'POST', {
                fullName,
                email,
                password,
                role
            });

            successMessage.textContent = 'Account created successfully! Redirecting to login page...';
            successMessage.style.display = 'block';
            registerForm.reset();

            setTimeout(() => {
                window.location.href = 'index.html';
            }, 2000);

        } catch (error) {
            errorMessage.textContent = error.message || 'Registration failed. Try again.';
            errorMessage.style.display = 'block';
        }
    });
});
