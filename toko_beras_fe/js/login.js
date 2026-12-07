
// Halaman Login Staf (Admin & Kasir) - Toko Beras Ummi Hj. Lilis
// Autentikasi JWT terintegrasi dengan backend Go & Gorilla Mu

document.addEventListener('DOMContentLoaded', function() {
  'use strict';

  // DOM Elements
  var loginForm = document.getElementById('login-form');
  var emailInput = document.getElementById('login-email');
  var passwordInput = document.getElementById('login-password');
  var passwordToggleBtn = document.getElementById('password-toggle-btn');
  var passwordToggleIcon = document.getElementById('password-toggle-icon');
  var submitBtn = document.getElementById('login-submit-btn');
  var submitText = document.getElementById('login-submit-text');
  var loginAlert = document.getElementById('login-alert');
  var loginAlertMsg = document.getElementById('login-alert-msg');
  var emailError = document.getElementById('email-error');
  var passwordError = document.getElementById('password-error');
  var titleEl = document.querySelector('.login-title');

  // Sesuaikan nama toko secara dinamis jika tersedia di CONFIG
  if (typeof CONFIG !== 'undefined' && CONFIG.STORE_NAME) {
    if (titleEl) {
      titleEl.textContent = CONFIG.STORE_NAME;
    }
    document.title = 'Login Staf - ' + CONFIG.STORE_NAME;
  }

  // 1. TOGGLE TAMPIL / SEMBUNYIKAN PASSWORD
  if (passwordToggleBtn && passwordInput) {
    passwordToggleBtn.addEventListener('click', function() {
      var isPassword = passwordInput.getAttribute('type') === 'password';
      if (isPassword) {
        passwordInput.setAttribute('type', 'text');
        if (passwordToggleIcon) passwordToggleIcon.textContent = '🙈';
        passwordToggleBtn.setAttribute('title', 'Sembunyikan password');
        passwordToggleBtn.setAttribute('aria-label', 'Sembunyikan password');
      } else {
        passwordInput.setAttribute('type', 'password');
        if (passwordToggleIcon) passwordToggleIcon.textContent = '👁️';
        passwordToggleBtn.setAttribute('title', 'Tampilkan password');
        passwordToggleBtn.setAttribute('aria-label', 'Tampilkan password');
      }
      passwordInput.focus();
    });
  }
  function showAlert(msg) {
    if (!loginAlert || !loginAlertMsg) return;
    loginAlertMsg.textContent = msg;
    loginAlert.classList.add('show');
  }

  function hideAlert() {
    if (!loginAlert) return;
    loginAlert.classList.remove('show');
  }

  function clearFieldErrors() {
    if (emailError) emailError.classList.remove('show');
    if (passwordError) passwordError.classList.remove('show');
    if (emailInput) emailInput.classList.remove('error');
    if (passwordInput) passwordInput.classList.remove('error');
    hideAlert();
  }

  function setLoadingState(isLoading) {
    if (!submitBtn || !submitText) return;
    if (isLoading) {
      submitBtn.disabled = true;
      submitBtn.classList.add('loading');
      submitText.textContent = 'Memverifikasi...';
    } else {
      submitBtn.disabled = false;
      submitBtn.classList.remove('loading');
      submitText.textContent = 'Masuk ke Sistem';
    }
  }
  if (emailInput) {
    emailInput.addEventListener('input', function() {
      if (emailError) emailError.classList.remove('show');
      emailInput.classList.remove('error');
      hideAlert();
    });
  }

  if (passwordInput) {
    passwordInput.addEventListener('input', function() {
      if (passwordError) passwordError.classList.remove('show');
      passwordInput.classList.remove('error');
      hideAlert();
    });
  }
  function clearPreviousSession() {
    try {
      sessionStorage.removeItem('admin_token');
      sessionStorage.removeItem('admin_role');
      sessionStorage.removeItem('cashier_token');
      sessionStorage.removeItem('cashier_role');
      sessionStorage.removeItem('cashier_user');
    } catch (e) {
      console.warn('Gagal membersihkan sessionStorage:', e);
    }
  }
  if (loginForm) {
    loginForm.addEventListener('submit', function(e) {
      e.preventDefault();
      clearFieldErrors();

      var email = emailInput ? emailInput.value.trim() : '';
      var password = passwordInput ? passwordInput.value : '';

      // Validasi Input Sisi Klien
      var hasError = false;

      if (!email) {
        if (emailError) {
          emailError.textContent = 'Email wajib diisi.';
          emailError.classList.add('show');
        }
        if (emailInput) emailInput.classList.add('error');
        hasError = true;
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        if (emailError) {
          emailError.textContent = 'Format email tidak valid.';
          emailError.classList.add('show');
        }
        if (emailInput) emailInput.classList.add('error');
        hasError = true;
      }

      if (!password) {
        if (passwordError) {
          passwordError.textContent = 'Password wajib diisi.';
          passwordError.classList.add('show');
        }
        if (passwordInput) passwordInput.classList.add('error');
        hasError = true;
      }

      if (hasError) {
        showAlert('Silakan lengkapi email dan password dengan benar.');
        return;
      }

      // Aktifkan indikator loading
      setLoadingState(true);

      // Panggil API Login yang sudah tersedia
      API.login(email, password)
        .then(function(res) {
          setLoadingState(false);

          if (!res || !res.token) {
            showAlert('Login gagal: Token tidak diterima dari server.');
            return;
          }

          var user = res.user || {};
          var role = user.role;

          clearPreviousSession();
          if (role === 'admin') {
            sessionStorage.setItem('admin_token', res.token);
            sessionStorage.setItem('admin_role', role);
            sessionStorage.setItem('show_admin_welcome_popup', 'true');
            if (typeof showToast === 'function') {
              showToast('Login berhasil sebagai Admin. Mengalihkan...', 'success');
            }
            setTimeout(function() {
              window.location.href = 'admin.html';
            }, 350);
          } else if (role === 'cashier') {
            sessionStorage.setItem('cashier_token', res.token);
            sessionStorage.setItem('cashier_role', role);
            sessionStorage.setItem('cashier_user', JSON.stringify(user));
            if (typeof showToast === 'function') {
              showToast('Login berhasil sebagai Kasir. Mengalihkan...', 'success');
            }
            setTimeout(function() {
              window.location.href = 'kasir.html';
            }, 350);
          } else {
            // Role tidak dikenali
            clearPreviousSession();
            var roleName = role ? String(role) : 'tidak diketahui';
            showAlert('Akses ditolak: Role akun ("' + roleName + '") tidak memiliki izin masuk ke sistem staf.');
          }
        })
        .catch(function(err) {
          setLoadingState(false);

          var errMsg = '';
          if (err && err.body && err.body.error) {
            errMsg = err.body.error;
          } else if (err && err.message) {
            errMsg = err.message;
          } else {
            errMsg = 'Terjadi kesalahan sistem.';
          }

          // Format pesan agar mudah dipahami pengguna
          if (err && (err.status === 401 || err.status === 400)) {
            errMsg = 'Email atau password salah. Silakan periksa kembali.';
          } else if (err && err.status === 0) {
            errMsg = 'Tidak dapat terhubung ke server backend Go. Pastikan server aktif di port 8080.';
          }

          showAlert(errMsg);
          if (typeof showToast === 'function') {
            showToast(errMsg, 'error');
          }
          if (passwordInput) {
            passwordInput.focus();
            passwordInput.select();
          }
        });
    });
  }
});
