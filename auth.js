// auth.js - simple client-side auth helper for dashboard pages
// Checks localStorage for a JWT token and calls /api/verify to ensure it's valid.

document.addEventListener('DOMContentLoaded', async () => {
  try {
    // Prefer server-backed token verification when a token exists
    const token = localStorage.getItem('token');
    if (token) {
      const res = await fetch('/api/verify', {
        headers: { 'Authorization': 'Bearer ' + token }
      });
      if (!res.ok) {
        // invalid/expired token
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = 'login.html';
        return;
      }
      const data = await res.json().catch(() => null);
      if (!data || !data.user) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = 'login.html';
        return;
      }
      // show server-provided user
      const user = data.user;
      const welcome = document.querySelector('.js-welcome');
      if (welcome) welcome.textContent = user.name || user.email || '';
      return;
    }

    // No token: allow demo/local users if `user` exists in localStorage (fallback)
    const localUser = JSON.parse(localStorage.getItem('user') || 'null');
    if (localUser && (localUser.email || localUser.name)) {
      const welcome = document.querySelector('.js-welcome');
      if (welcome) welcome.textContent = localUser.name || localUser.email || '';
      return; // allow page to load for demo user
    }

    // Neither token nor local user: redirect to login
    window.location.href = 'login.html';

  } catch (err) {
    console.error('Auth check failed', err);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = 'login.html';
  }
});
