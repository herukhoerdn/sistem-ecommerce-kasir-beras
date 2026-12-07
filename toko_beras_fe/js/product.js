// Halaman Detail Produk - Toko Beras
document.addEventListener('DOMContentLoaded', function() {
  // Wajibkan login pelanggan sebelum melihat detail produk
  if (typeof requireCustomerAuth === 'function' && !requireCustomerAuth()) {
    return;
  }

  var app = document.getElementById('app');
  document.body.insertBefore(createHeader(), app);

  updateCartBadge();
  var slug = getQueryParam('slug');

  if (!slug) {
    showProductNotFound();
    return;
  }

  function showProductNotFound() {
    app.innerHTML =
      '<nav class="breadcrumb" aria-label="Breadcrumb">' +
        '<a href="index.html" class="breadcrumb-btn" title="Kembali ke Beranda">' +
          '<span class="breadcrumb-home-icon">🏠</span>' +
          '<span>Beranda</span>' +
        '</a>' +
        '<span class="breadcrumb-sep" aria-hidden="true">›</span>' +
        '<span class="breadcrumb-current">Produk Tidak Ditemukan</span>' +
      '</nav>' +
      '<div class="empty-state">' +
        '<div class="empty-state-icon">🌾</div>' +
        '<p class="empty-state-text">Produk tidak ditemukan</p>' +
        '<a href="index.html" class="btn btn-primary">Kembali ke Beranda</a>' +
      '</div>';
  }

  function loadProduct() {
    showLoading(app);

    API.getProduct(slug)
      .then(function(product) {
        renderProductDetail(product);
      })
      .catch(function(err) {
        if (err && err.status === 404) {
          showProductNotFound();
        } else {
          var errMsg = (err && err.body && err.body.error) || 'Gagal memuat detail produk. Silakan coba lagi.';
          showError(app, errMsg, loadProduct);
        }
      });
  }

  function renderProductDetail(product) {
    document.title = product.name + ' - ' + (CONFIG.STORE_NAME || 'Toko Beras');
    var stepsList = (product.production_process || '')
      .split('\n')
      .map(function(s) { return s.trim(); })
      .filter(function(s) { return s.length > 0; });

    var stepsHtml = '';
    if (stepsList.length > 0) {
      stepsHtml =
        '<h3 class="product-detail-section-title">Proses Produksi</h3>' +
        '<ol class="process-steps">' +
          stepsList.map(function(step) {
            return '<li class="process-step">' + escapeHtml(step) + '</li>';
          }).join('') +
        '</ol>';
    }

    var isStockAvailable = product.stock > 0;
    var unit = product.unit || 'kg';

    var detailProcessButtonHtml =
      '<div class="product-detail-process-cta">' +
        '<a href="detail-proses.html" class="btn btn-outline btn-detail-proses">' +
          '<span style="font-size: 1.25rem;">🌾</span>' +
          '<span>Lihat Detail Proses (Dari Padi Menjadi Beras)</span>' +
          '<span style="font-size: 1.1rem; margin-left: 4px;">→</span>' +
        '</a>' +
      '</div>';

    var stepsHtml = '';
    if (stepsList.length > 0) {
      stepsHtml =
        '<div class="product-detail-process-box">' +
          '<h3 class="product-detail-section-title"><span>🌱</span> Proses Produksi:</h3>' +
          '<ol class="process-steps">' +
            stepsList.map(function(step) {
              return '<li class="process-step">' + escapeHtml(step) + '</li>';
            }).join('') +
          '</ol>' +
          detailProcessButtonHtml +
        '</div>';
    } else {
      stepsHtml = detailProcessButtonHtml;
    }

    var stockInfoHtml = '';
    var actionSectionHtml = '';

    if (isStockAvailable) {
      stockInfoHtml =
        '<div class="product-detail-stock available">' +
          '<span class="stock-badge-icon">📦</span> Stok tersedia: <strong>' + product.stock + ' ' + escapeHtml(unit) + '</strong>' +
        '</div>';

      var initialQty = Math.min(1, product.stock);
      if (initialQty < 0.5) initialQty = 0.5;

      actionSectionHtml =
        '<div class="add-to-cart-section" id="add-to-cart-container">' +
          '<div class="form-group">' +
            '<label for="qty-input" class="form-label">Pilih Jumlah Pembelian (' + escapeHtml(unit) + '):</label>' +
            '<div class="add-cart-row">' +
              '<div class="qty-control">' +
                '<button type="button" class="qty-btn" id="qty-minus" aria-label="Kurangi jumlah">−</button>' +
                '<input type="number" id="qty-input" class="qty-input" value="' + initialQty + '" min="0.5" max="' + product.stock + '" step="0.5" aria-label="Jumlah pembelian">' +
                '<button type="button" class="qty-btn" id="qty-plus" aria-label="Tambah jumlah">+</button>' +
              '</div>' +
              '<span class="qty-unit-label">' + escapeHtml(unit) + '</span>' +
              '<button type="button" class="btn btn-primary" id="add-to-cart-btn">' +
                '<span>🛒</span> Masuk Keranjang' +
              '</button>' +
              '<button type="button" class="btn btn-gold" id="btn-checkout-direct" title="Beli dan langsung checkout">' +
                '<span>⚡</span> Lanjut Checkout →' +
              '</button>' +
            '</div>' +
            '<div id="in-cart-info"></div>' +
          '</div>' +
          '<div id="cart-feedback"></div>' +
        '</div>';
    } else {
      stockInfoHtml =
        '<div class="product-detail-stock out-of-stock">' +
          '<span class="stock-badge-icon">⚠️</span> Stok: <strong>Habis</strong>' +
        '</div>';

      actionSectionHtml =
        '<div class="out-of-stock-section">' +
          '<p style="font-size: 1.1rem; font-weight: 700; color: var(--color-error); margin-bottom: 6px;">Stok Saat Ini Kosong</p>' +
          '<p style="font-size: 0.98rem; color: var(--color-text-light); margin-bottom: 16px;">' +
            'Maaf, stok untuk produk ini sedang kosong. Silakan cek pilihan beras lainnya.' +
          '</p>' +
          '<div style="display: flex; gap: 12px; justify-content: center; flex-wrap: wrap;">' +
            '<a href="index.html#search-input" class="btn btn-primary">' +
              '🔍 Cari Produk Beras Lain' +
            '</a>' +
          '</div>' +
        '</div>';
    }
    var backendOrigin = CONFIG.API_BASE.replace(/\/api\/?$/, '');

    var imageUrl = product.image_url || 'img/placeholder.svg';

    if (imageUrl.startsWith('/uploads/')) {
      imageUrl = backendOrigin + imageUrl;
    }

    var container = document.createElement('div');
    container.innerHTML =
      '<nav class="breadcrumb" aria-label="Breadcrumb">' +
        '<a href="index.html" class="breadcrumb-btn" title="Kembali ke Beranda">' +
          '<span class="breadcrumb-home-icon">🏠</span>' +
          '<span>Beranda</span>' +
        '</a>' +
        '<span class="breadcrumb-sep" aria-hidden="true">›</span>' +
        '<span class="breadcrumb-current" aria-current="page">' + escapeHtml(product.name) + '</span>' +
      '</nav>' +
      '<article class="product-detail">' +
        '<div class="product-detail-img-container">' +
          '<img src="' + escapeHtml(imageUrl) + '" alt="' + escapeHtml(product.name) + '" class="product-detail-img">' +
          '<div class="product-badge-quality">🌾 100% Alami & Higienis</div>' +
        '</div>' +
        '<div class="product-detail-body">' +
          '<h1 class="product-detail-name">' + escapeHtml(product.name) + '</h1>' +
          '<div class="product-detail-price-wrapper">' +
            '<div class="product-detail-price">' + formatPricePerUnit(product.price, product.unit) + '</div>' +
          '</div>' +
          stockInfoHtml +
          '<div class="product-detail-desc">' + escapeHtml(product.description || '') + '</div>' +
          stepsHtml +
          actionSectionHtml +
        '</div>' +
      '</article>';

    app.innerHTML = '';
    app.appendChild(container);
    var img = app.querySelector('.product-detail-img');
    if (img) setImageFallback(img);

    if (isStockAvailable) {
      setupAddToCart(product);
    }
  }

  function setupAddToCart(product) {
    var qtyInput = document.getElementById('qty-input');
    var btnMinus = document.getElementById('qty-minus');
    var btnPlus = document.getElementById('qty-plus');
    var btnAdd = document.getElementById('add-to-cart-btn');
    var btnCheckout = document.getElementById('btn-checkout-direct');
    var inCartInfo = document.getElementById('in-cart-info');
    var feedback = document.getElementById('cart-feedback');
    var unit = product.unit || 'kg';

    function updateInCartNotice() {
      var inCart = Cart.getItemQuantity(product.slug);
      if (inCart > 0) {
        inCartInfo.innerHTML =
          '<p class="cart-item-warning" style="margin-top: 8px;">' +
            'Sudah ada <strong>' + inCart + ' ' + escapeHtml(unit) + '</strong> di keranjang belanja Anda.' +
          '</p>';
      } else {
        inCartInfo.innerHTML = '';
      }
    }

    updateInCartNotice();

    btnMinus.addEventListener('click', function() {
      var current = parseFloat(qtyInput.value) || 0.5;
      var next = Math.round((current - 0.5) * 10) / 10;
      if (next < 0.5) next = 0.5;
      qtyInput.value = next;
    });

    btnPlus.addEventListener('click', function() {
      var current = parseFloat(qtyInput.value) || 0.5;
      var next = Math.round((current + 0.5) * 10) / 10;
      if (next > product.stock) {
        next = product.stock;
        showToast('Maksimum pembelian sesuai stok: ' + product.stock + ' ' + unit, 'warning');
      }
      qtyInput.value = next;
    });

    qtyInput.addEventListener('change', function() {
      var val = parseFloat(qtyInput.value);
      if (isNaN(val) || val < 0.5) {
        val = 0.5;
      } else if (val > product.stock) {
        val = product.stock;
        showToast('Maksimum pembelian ' + product.stock + ' ' + unit, 'warning');
      } else {
        // Bulatkan ke kelipatan 0.5 terdekat
        val = Math.round(val * 2) / 2;
      }
      qtyInput.value = val;
    });

    function handleAddToCart(isDirectCheckout) {
      var qty = parseFloat(qtyInput.value);
      if (isNaN(qty) || qty <= 0) {
        showToast('Jumlah tidak valid.', 'error');
        return;
      }

      if (qty < 0.5) {
        showToast('Minimal pembelian 0.5 ' + unit + '.', 'warning');
        return;
      }

      if (qty > product.stock) {
        showToast('Jumlah melebihi stok yang tersedia (' + product.stock + ' ' + unit + ').', 'error');
        return;
      }

      var inCart = Cart.getItemQuantity(product.slug);
      if (inCart + qty > product.stock) {
        if (isDirectCheckout && inCart > 0) {
          window.location.href = 'checkout.html';
          return;
        }
        var sisa = Math.round((product.stock - inCart) * 10) / 10;
        if (sisa <= 0) {
          showToast('Seluruh stok (' + product.stock + ' ' + unit + ') sudah ada di keranjang Anda.', 'error');
        } else {
          showToast('Jumlah melebihi stok. Di keranjang sudah ada ' + inCart + ' ' + unit + '. Maksimum tambahan: ' + sisa + ' ' + unit + '.', 'error');
        }
        return;
      }

      var success = Cart.addItem(product, qty);
      if (success) {
        updateCartBadge();
        updateInCartNotice();

        if (isDirectCheckout) {
          window.location.href = 'checkout.html';
          return;
        }

        showToast('Berhasil ditambahkan ke keranjang!', 'success');

        feedback.innerHTML =
          '<div class="success-box">' +
            '<div class="success-box-icon">✓</div>' +
            '<div class="success-box-text">' +
              escapeHtml(product.name) + ' (' + qty + ' ' + escapeHtml(unit) + ') berhasil ditambahkan ke keranjang!' +
            '</div>' +
            '<div class="success-box-actions">' +
              '<a href="cart.html" class="btn btn-primary">Lihat Keranjang</a>' +
              '<a href="index.html" class="btn btn-secondary">Lanjut Belanja</a>' +
            '</div>' +
          '</div>';
      } else {
        showToast('Gagal menambahkan ke keranjang: stok tidak mencukupi.', 'error');
      }
    }

    btnAdd.addEventListener('click', function() {
      handleAddToCart(false);
    });

    if (btnCheckout) {
      btnCheckout.addEventListener('click', function() {
        handleAddToCart(true);
      });
    }
  }
  
  loadProduct();
});
