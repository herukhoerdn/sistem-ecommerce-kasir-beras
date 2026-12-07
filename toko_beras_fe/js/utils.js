// Utilitas bersama Toko Beras Ummi Hj.LILIS

/**
 * Format angka ke Rupiah (Rp 13.500)
 */
function formatRupiah(amount) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(amount);
}
function formatDate(isoString) {
  if (!isoString) return '-';
  var date = new Date(isoString);
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date);
}
function formatDateShort(isoString) {
  if (!isoString) return '-';
  var date = new Date(isoString);
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  }).format(date);
}

function getQueryParam(name) {
  var params = new URLSearchParams(window.location.search);
  return params.get(name);
}

function setQueryParam(name, value) {
  var url = new URL(window.location);
  if (value) {
    url.searchParams.set(name, value);
  } else {
    url.searchParams.delete(name);
  }
  window.history.replaceState({}, '', url);
}

function showLoading(container) {
  container.innerHTML =
    '<div class="loading">' +
      '<div class="spinner"></div>' +
      '<p>Memuat...</p>' +
    '</div>';
}

function hideLoading(container) {
  var loading = container.querySelector('.loading');
  if (loading) loading.remove();
}
function showError(container, message, retryFn) {
  container.innerHTML =
    '<div class="error-state">' +
      '<p class="error-message">' + escapeHtml(message) + '</p>' +
      (retryFn ? '<button class="btn btn-secondary retry-btn">Coba Lagi</button>' : '') +
    '</div>';
  if (retryFn) {
    container.querySelector('.retry-btn').addEventListener('click', retryFn);
  }
}
function showToast(message, type) {
  type = type || 'info';
  var existing = document.querySelector('.toast');
  if (existing) existing.remove();

  var toast = document.createElement('div');
  toast.className = 'toast toast-' + type;
  toast.textContent = message;
  document.body.appendChild(toast);

  requestAnimationFrame(function() {
    toast.classList.add('show');
  });

  setTimeout(function() {
    toast.classList.remove('show');
    setTimeout(function() { toast.remove(); }, 300);
  }, 3000);
}

function escapeHtml(text) {
  var div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function debounce(fn, delay) {
  var timer;
  return function() {
    var args = arguments;
    var context = this;
    clearTimeout(timer);
    timer = setTimeout(function() { fn.apply(context, args); }, delay);
  };
}
function updateCartBadge() {
  var badges = document.querySelectorAll('.cart-badge');
  var count = Cart.getCount();
  badges.forEach(function(badge) {
    badge.textContent = count;
    badge.style.display = count > 0 ? 'inline-flex' : 'none';
  });
}

function createHeader() {
  var count = Cart.getCount();

  // Cek apakah pelanggan sedang login
  var customerUser = null;
  try {
    var raw = sessionStorage.getItem('customer_user');
    if (raw) customerUser = JSON.parse(raw);
  } catch(e) {}

  // Bangun bagian kanan header
  var rightActions = '<a href="cart.html" class="cart-link" title="Keranjang">' +
    '🛒' +
    '<span class="cart-badge" style="display:' + (count > 0 ? 'inline-flex' : 'none') + '">' + count + '</span>' +
    '</a>';

  if (customerUser) {
    // Tampilkan link Pesanan Saya + nama pelanggan + tombol Keluar
    rightActions +=
      '<a href="pesanan-saya.html" class="btn-header-orders" title="Pesanan Saya">📦 <span class="btn-header-orders-text">Pesanan Saya</span></a>' +
      '<div class="header-customer-info">' +
        '<span class="header-customer-name">👤 ' + escapeHtml(customerUser.name || 'Pelanggan') + '</span>' +
        '<button type="button" class="btn-logout-customer" id="btn-logout-customer" title="Keluar">Keluar</button>' +
      '</div>';
  } else {
    // Belum login: tampilkan tombol Masuk & Daftar
    rightActions +=
      '<div class="header-auth-links">' +
        '<a href="login-pelanggan.html" class="btn-header-login">Masuk</a>' +
        '<a href="register-pelanggan.html" class="btn-header-register">Daftar</a>' +
      '</div>';
  }

  var header = document.createElement('header');
  header.className = 'header';
  header.innerHTML =
    '<a href="index.html" class="header-brand">' +
      '<span class="brand-icon">🌾</span>' +
      '<span>' + escapeHtml(CONFIG.STORE_NAME) + '</span>' +
    '</a>' +
    '<div class="header-actions">' + rightActions + '</div>';

  // Pasang event logout setelah elemen masuk DOM
  setTimeout(function() {
    var logoutBtn = document.getElementById('btn-logout-customer');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', function() {
        try {
          sessionStorage.removeItem('customer_token');
          sessionStorage.removeItem('customer_user');
          localStorage.removeItem('cart');
          localStorage.removeItem('cart_guest');
        } catch(e) {}
        showToast('Anda telah keluar.', 'info');
        setTimeout(function() { window.location.href = 'login-pelanggan.html'; }, 800);
      });
    }
  }, 0);

  return header;
}

function formatPricePerUnit(price, unit) {
  return formatRupiah(price) + ' per ' + (unit || 'kg');
}

function setImageFallback(img) {
  img.addEventListener('error', function() {
    this.src = 'img/placeholder.svg';
    this.alt = 'Gambar tidak tersedia';
  });
}

function getStatusText(status) {
  var map = {
    'pending': 'Menunggu Pembayaran',
    'paid': 'Pembayaran Diterima',
    'shipped': 'Dikirim',
    'selesai': 'Selesai',
    'dibatalkan': 'Dibatalkan'
  };
  return map[status] || status;
}
function getStatusBadgeClass(status) {
  return 'badge badge-' + status;
}

/**
 * Guard Autentikasi Pelanggan:
 * Wajibkan login sebelum bisa melihat atau memesan produk.
 * Jika belum login, simpan tujuan dan alihkan ke login-pelanggan.html.
 */
function requireCustomerAuth() {
  var token = null;
  try {
    token = sessionStorage.getItem('customer_token');
  } catch (e) {}

  if (!token) {
    try {
      var currentFile = window.location.pathname.split('/').pop() || 'index.html';
      var targetUrl = currentFile + (window.location.search || '');
      sessionStorage.setItem('post_login_redirect', targetUrl);
    } catch (e) {}
    window.location.replace('login-pelanggan.html');
    return false;
  }
  return true;
}
