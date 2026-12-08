// Autentikasi Pelanggan – Toko Beras Ummi Hj. Lilis
// Menangani login dan register untuk pelanggan (role: customer)
(function () {
  'use strict';

  // ── Helper umum ──────────────────────────────────────────────

  function getEl(id) { return document.getElementById(id); }

  function showAlert(type, msg) {
    var alertEl = getEl('auth-alert');
    var alertMsg = getEl('auth-alert-msg');
    var alertIcon = getEl('auth-alert-icon');
    if (!alertEl || !alertMsg) return;

    alertEl.className = 'auth-alert show auth-alert--' + type;
    alertMsg.textContent = msg;
    if (alertIcon) {
      alertIcon.textContent = type === 'success' ? '✅' : '⚠️';
    }
    alertEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function hideAlert() {
    var alertEl = getEl('auth-alert');
    if (!alertEl) return;
    alertEl.className = 'auth-alert';
  }

  function showFieldError(id, show) {
    var el = getEl(id);
    if (!el) return;
    if (show) {
      el.classList.add('show');
    } else {
      el.classList.remove('show');
    }
  }

  function markFieldError(inputEl, hasError) {
    if (!inputEl) return;
    if (hasError) {
      inputEl.classList.add('error');
    } else {
      inputEl.classList.remove('error');
    }
  }

  function setLoading(btnId, textId, isLoading, loadingText, defaultText) {
    var btn = getEl(btnId);
    var text = getEl(textId);
    if (!btn || !text) return;
    if (isLoading) {
      btn.disabled = true;
      btn.classList.add('loading');
      text.textContent = loadingText;
    } else {
      btn.disabled = false;
      btn.classList.remove('loading');
      text.textContent = defaultText;
    }
  }

  // Setup toggle password
  function setupPasswordToggle(inputId, toggleBtnId, toggleIconId) {
    var input = getEl(inputId);
    var btn = getEl(toggleBtnId);
    var icon = getEl(toggleIconId);
    if (!input || !btn) return;
    btn.addEventListener('click', function () {
      var isPassword = input.getAttribute('type') === 'password';
      input.setAttribute('type', isPassword ? 'text' : 'password');
      if (icon) icon.textContent = isPassword ? '🙈' : '👁️';
      btn.setAttribute('title', isPassword ? 'Sembunyikan password' : 'Tampilkan password');
      btn.setAttribute('aria-label', isPassword ? 'Sembunyikan password' : 'Tampilkan password');
      input.focus();
    });
  }

  // Bersihkan seluruh sesi (admin, kasir, pelanggan) sebelum simpan sesi baru
  function clearAllSessions() {
    try {
      sessionStorage.removeItem('admin_token');
      sessionStorage.removeItem('admin_role');
      sessionStorage.removeItem('cashier_token');
      sessionStorage.removeItem('cashier_role');
      sessionStorage.removeItem('cashier_user');
      sessionStorage.removeItem('customer_token');
      sessionStorage.removeItem('customer_user');
      // Bersihkan keranjang tamu & keranjang global lama agar tidak tertukar antar user
      localStorage.removeItem('cart');
      localStorage.removeItem('cart_guest');
    } catch (e) {}
  }

  // ── Halaman Login ────────────────────────────────────────────

  var loginForm = getEl('login-form');
  if (loginForm) {
    setupPasswordToggle('login-password', 'password-toggle-btn', 'password-toggle-icon');

    loginForm.addEventListener('submit', function (e) {
      e.preventDefault();
      hideAlert();

      var emailInput    = getEl('login-email');
      var passwordInput = getEl('login-password');
      var email         = (emailInput ? emailInput.value : '').trim();
      var password      = passwordInput ? passwordInput.value : '';

      // Validasi
      var valid = true;

      var emailOk = email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
      showFieldError('email-error', !emailOk);
      markFieldError(emailInput, !emailOk);
      if (!emailOk) valid = false;

      var passOk = password.length > 0;
      showFieldError('password-error', !passOk);
      markFieldError(passwordInput, !passOk);
      if (!passOk) valid = false;

      if (!valid) return;

      setLoading('login-submit-btn', 'login-submit-text', true, 'Memverifikasi...', 'Masuk');

      API.login(email, password)
        .then(function (res) {
          // Hanya izinkan role customer
          if (!res.user || res.user.role !== 'customer') {
            showAlert('error', 'Akun ini bukan akun pelanggan. Silakan gunakan halaman login Admin/Kasir.');
            setLoading('login-submit-btn', 'login-submit-text', false, '', 'Masuk');
            return;
          }

          // Simpan sesi pelanggan
          clearAllSessions();
          try {
            sessionStorage.setItem('customer_token', res.token);
            sessionStorage.setItem('customer_user', JSON.stringify(res.user));
          } catch (e) {}

          // Redirect ke tujuan sebelumnya (checkout) atau beranda
          var redirect = 'index.html';
          try {
            var dest = sessionStorage.getItem('post_login_redirect');
            if (dest) {
              sessionStorage.removeItem('post_login_redirect');
              redirect = dest;
            }
          } catch (e) {}

          window.location.replace(redirect);
        })
        .catch(function (err) {
          var msg = (err && err.body && err.body.error)
            ? err.body.error
            : 'Email atau password salah. Silakan coba lagi.';
          showAlert('error', msg);
          setLoading('login-submit-btn', 'login-submit-text', false, '', 'Masuk');
        });
    });
  }

  // ── Halaman Register ─────────────────────────────────────────

  var registerForm = getEl('register-form');
  if (registerForm) {
    setupPasswordToggle('reg-password', 'password-toggle-btn', 'password-toggle-icon');

    registerForm.addEventListener('submit', function (e) {
      e.preventDefault();
      hideAlert();

      var nameInput     = getEl('reg-name');
      var emailInput    = getEl('reg-email');
      var passwordInput = getEl('reg-password');
      var addressInput  = getEl('reg-address');

      var name     = (nameInput     ? nameInput.value     : '').trim();
      var email    = (emailInput    ? emailInput.value    : '').trim();
      var password = passwordInput  ? passwordInput.value : '';
      var address  = (addressInput  ? addressInput.value  : '').trim();

      // Reset error
      showFieldError('name-error', false);
      showFieldError('email-error', false);
      showFieldError('password-error', false);
      markFieldError(nameInput, false);
      markFieldError(emailInput, false);
      markFieldError(passwordInput, false);

      var valid = true;

      var nameOk = name.length >= 2;
      if (!nameOk) {
        showFieldError('name-error', true);
        markFieldError(nameInput, true);
        valid = false;
      }

      var emailOk = email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
      if (!emailOk) {
        showFieldError('email-error', true);
        markFieldError(emailInput, true);
        valid = false;
      }

      var passOk = password.length >= 6;
      if (!passOk) {
        showFieldError('password-error', true);
        markFieldError(passwordInput, true);
        valid = false;
      }

      if (!valid) return;

      setLoading('register-submit-btn', 'register-submit-text', true, 'Mendaftarkan...', 'Daftar Sekarang');

      var payload = { name: name, email: email, password: password };
      if (address) payload.address = address;

      API.register(payload)
        .then(function () {
          showAlert('success', 'Registrasi berhasil! Silakan login dengan akun Anda.');
          setTimeout(function () {
            window.location.href = 'login-pelanggan.html';
          }, 1800);
        })
        .catch(function (err) {
          var msg = (err && err.body && err.body.error)
            ? err.body.error
            : 'Registrasi gagal. Silakan coba lagi.';
          showAlert('error', msg);
          setLoading('register-submit-btn', 'register-submit-text', false, '', 'Daftar Sekarang');
        });
    });
  }

})();
