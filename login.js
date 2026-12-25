const form = document.getElementById('login-form');
const usernameInput = document.getElementById('username');
const passwordInput = document.getElementById('password');
const errorBox = document.getElementById('login-error');
const submitButton = document.getElementById('login-button');
const toggleButton = document.getElementById('toggle-password');

// Frontend statis (mis. GitHub Pages) dapat memanggil backend di alamat lain.
const RUNTIME_CONFIG = window.DAPUR_CONFIG || {};
const API_BASE = String(RUNTIME_CONFIG.apiBase || '').trim().replace(/\/+$/, '');
const LOGIN_ENDPOINT = API_BASE ? `${API_BASE}/api/login` : 'api/login';

function showError(message) {
  errorBox.textContent = message;
  errorBox.hidden = !message;
}

toggleButton?.addEventListener('click', () => {
  const isPassword = passwordInput.type === 'password';
  passwordInput.type = isPassword ? 'text' : 'password';
  toggleButton.textContent = isPassword ? 'Sembunyikan' : 'Lihat';
  passwordInput.focus();
});

form?.addEventListener('submit', async (event) => {
  event.preventDefault();
  showError('');

  const username = usernameInput.value.trim();
  const password = passwordInput.value.trim();
  if (!username) {
    showError('Username wajib diisi.');
    usernameInput.focus();
    return;
  }
  if (!password) {
    showError('Kata sandi wajib diisi.');
    passwordInput.focus();
    return;
  }

  submitButton.disabled = true;
  submitButton.classList.add('is-loading');
  submitButton.querySelector('span').textContent = 'Memeriksa…';

  try {
    const response = await fetch(LOGIN_ENDPOINT, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      showError(data.error || 'Gagal masuk. Coba lagi.');
      if (response.status === 401) {
        passwordInput.value = '';
        passwordInput.focus();
      }
      return;
    }

    window.location.replace('./');
  } catch {
    showError('Tidak bisa terhubung ke server. Periksa koneksi Anda.');
  } finally {
    submitButton.disabled = false;
    submitButton.classList.remove('is-loading');
    submitButton.querySelector('span').textContent = 'Masuk';
  }
});

usernameInput?.addEventListener('input', () => {
  if (!errorBox.hidden) showError('');
});

passwordInput?.addEventListener('input', () => {
  if (!errorBox.hidden) showError('');
});
