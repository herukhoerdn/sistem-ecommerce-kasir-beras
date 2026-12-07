// Logika Halaman Kasir (Point of Sale / POS) - Toko Beras
// Berjalan dengan backend Go (Gorilla Mux + PostgreSQL + JWT)
document.addEventListener('DOMContentLoaded', function() {
  'use strict';

  // State Kasir
  var currentUser = null;
  var allProducts = [];
  var productMap = {};
  var categoriesList = [];
  var selectedCategory = '';
  var searchQuery = '';
  var posCart = []; // Array of { product_id, slug, name, price, unit, stock, quantity, image_url }
  var lastCompletedTransaction = null;

  // DOM Elements - Header & Autentikasi
  var cashierNameBadge = document.getElementById('cashier-name-badge');
  var cashierLogoutBtn = document.getElementById('cashier-logout-btn');
  var authModal = document.getElementById('cashier-auth-modal');
  var loginForm = document.getElementById('cashier-login-form');
  var emailInput = document.getElementById('cashier-email-input');
  var passwordInput = document.getElementById('cashier-password-input');
  var authError = document.getElementById('cashier-auth-error');
  var loginBtn = document.getElementById('cashier-login-btn');

  // DOM Elements - Katalog & Pencarian
  var searchInput = document.getElementById('pos-search-input');
  var refreshBtn = document.getElementById('pos-search-refresh-btn');
  var categoryFilters = document.getElementById('pos-category-filters');
  var catalogCount = document.getElementById('pos-catalog-count');
  var productGrid = document.getElementById('pos-product-grid');

  // DOM Elements - Keranjang & Form Pelanggan
  var cartCountBadge = document.getElementById('pos-cart-count-badge');
  var btnClearCart = document.getElementById('pos-btn-clear-cart');
  var custNameInput = document.getElementById('pos-cust-name');
  var custPhoneInput = document.getElementById('pos-cust-phone');
  var cartItemsWrapper = document.getElementById('pos-cart-items');
  var summaryQty = document.getElementById('pos-summary-qty');
  var summaryTotalPrice = document.getElementById('pos-summary-total-price');

  // DOM Elements - Pembayaran
  var cashInput = document.getElementById('pos-cash-input');
  var quickCashContainer = document.getElementById('pos-quick-cash-container');
  var changeBox = document.getElementById('pos-change-box');
  var changeAmount = document.getElementById('pos-change-amount');
  var submitBtn = document.getElementById('pos-submit-btn');
  var submitText = document.getElementById('pos-submit-text');

  // DOM Elements - Modal Struk
  var receiptModal = document.getElementById('receipt-modal-overlay');
  var receiptCloseBtn = document.getElementById('receipt-modal-close');
  var recOrderId = document.getElementById('rec-order-id');
  var recDate = document.getElementById('rec-date');
  var recCashier = document.getElementById('rec-cashier');
  var recCustomer = document.getElementById('rec-customer');
  var recItemsBody = document.getElementById('rec-items-body');
  var recTotalPrice = document.getElementById('rec-total-price');
  var recAmountPaid = document.getElementById('rec-amount-paid');
  var recChangeAmount = document.getElementById('rec-change-amount');
  var receiptBtnPrint = document.getElementById('receipt-btn-print');
  var receiptBtnNew = document.getElementById('receipt-btn-new');

  // 1. MANAJEMEN AUTENTIKASI KASIR (JWT)
  function checkCashierAuth() {
  var token = sessionStorage.getItem('cashier_token');
  var rawUser = sessionStorage.getItem('cashier_user');
  var role = sessionStorage.getItem('cashier_role');

  if (!token || !rawUser) {
    sessionStorage.removeItem('cashier_token');
    sessionStorage.removeItem('cashier_role');
    sessionStorage.removeItem('cashier_user');

    showAuthModal();
    return;
  }

  try {
    currentUser = JSON.parse(rawUser);
  } catch (e) {
    currentUser = null;
  }

  // Hanya akun dengan role cashier yang boleh masuk
  if (!currentUser || currentUser.role !== 'cashier' || role !== 'cashier') {
    sessionStorage.removeItem('cashier_token');
    sessionStorage.removeItem('cashier_role');
    sessionStorage.removeItem('cashier_user');

    currentUser = null;
    showAuthModal('Akses ditolak. Silakan login menggunakan akun kasir.');
    return;
  }

    updateCashierBadge();
    hideAuthModal();
    initPOS();
  }

  function updateCashierBadge() {
    if (!cashierNameBadge) return;
    if (currentUser && currentUser.name) {
      var roleLabel = (currentUser.role === 'admin') ? 'Admin/Kasir' : 'Kasir';
      cashierNameBadge.textContent = roleLabel + ': ' + currentUser.name;
    } else {
      cashierNameBadge.textContent = 'Kasir Aktif';
    }
  }

  function showAuthModal(errorMsg) {
    if (authError) {
      if (errorMsg) {
        authError.textContent = errorMsg;
        authError.classList.add('show');
      } else {
        authError.classList.remove('show');
      }
    }
    if (passwordInput) passwordInput.value = '';
    if (authModal) authModal.classList.add('show');
    setTimeout(function() {
      if (emailInput) emailInput.focus();
    }, 150);
  }

  function hideAuthModal() {
    if (authModal) authModal.classList.remove('show');
  }

  if (loginForm) {
    loginForm.addEventListener('submit', function(e) {
      e.preventDefault();
      var email = emailInput ? emailInput.value.trim() : '';
      var password = passwordInput ? passwordInput.value : '';

      if (!email || !password) {
        showAuthModal('Email dan password wajib diisi.');
        return;
      }

      if (loginBtn) {
        loginBtn.disabled = true;
        loginBtn.textContent = 'Memverifikasi...';
      }

      API.login(email, password)
        .then(function(res) {
          if (loginBtn) {
            loginBtn.disabled = false;
            loginBtn.textContent = 'Masuk ke Kasir';
          }

          if (res && res.token) {
            var role = (res.user && res.user.role) ? res.user.role : '';
            if (role !== 'cashier') {
              showAuthModal('Akses ditolak: Halaman kasir hanya dapat diakses oleh akun kasir.');
            return;
            }
            // Simpan autentikasi kasir
            sessionStorage.setItem('cashier_token', res.token);
            sessionStorage.setItem('cashier_role', role);
            if (res.user) {
              sessionStorage.setItem('cashier_user', JSON.stringify(res.user));
              currentUser = res.user;
            }

            // // Jika admin, izinkan juga sinkronisasi ke admin_token
            // if (role === 'admin') {
            //   sessionStorage.setItem('admin_token', res.token);
            //   sessionStorage.setItem('admin_role', role);
            // }

            updateCashierBadge();
            hideAuthModal();
            showToast('Selamat datang, ' + (res.user ? res.user.name : 'Kasir') + '!', 'success');
            initPOS();
          } else {
            showAuthModal('Gagal login: Token tidak diterima dari server.');
          }
        })
        .catch(function(err) {
          if (loginBtn) {
            loginBtn.disabled = false;
            loginBtn.textContent = 'Masuk ke Kasir';
          }
          var msg = (err && err.body && err.body.error) ? err.body.error : (err && err.message ? err.message : 'Login gagal. Periksa email dan password.');
          showAuthModal(msg);
        });
    });
  }

  if (cashierLogoutBtn) {
    cashierLogoutBtn.addEventListener('click', function() {
      sessionStorage.removeItem('cashier_token');
      sessionStorage.removeItem('cashier_role');
      sessionStorage.removeItem('cashier_user');
      currentUser = null;
      posCart = [];

      window.location.href = 'login.html';
    });
  }

  // 2. INISIALISASI & LOAD DATA PRODUK & KATEGORI

  function initPOS() {
    loadCategories();
    loadProducts();
  }

  function loadCategories() {
    API.getCategories()
      .then(function(categories) {
        categoriesList = Array.isArray(categories) ? categories : [];
        renderCategoryFilters();
      })
      .catch(function(err) {
        console.error('Gagal memuat kategori kasir:', err);
      });
  }

  function renderCategoryFilters() {
    if (!categoryFilters) return;
    categoryFilters.innerHTML = '';

    // Tombol "Semua Kategori"
    var allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = 'pos-cat-btn' + (selectedCategory === '' ? ' active' : '');
    allBtn.textContent = 'Semua Kategori';
    allBtn.dataset.category = '';
    allBtn.addEventListener('click', function() {
      selectedCategory = '';
      updateCategoryButtons();
      filterAndRenderProducts();
    });
    categoryFilters.appendChild(allBtn);

    // Kategori dinamis dari database
    categoriesList.forEach(function(cat) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pos-cat-btn' + (String(selectedCategory) === String(cat.id) ? ' active' : '');
      btn.textContent = cat.name;
      btn.dataset.category = cat.id;
      btn.addEventListener('click', function() {
        selectedCategory = String(cat.id);
        updateCategoryButtons();
        filterAndRenderProducts();
      });
      categoryFilters.appendChild(btn);
    });
  }

  function updateCategoryButtons() {
    if (!categoryFilters) return;
    var btns = categoryFilters.querySelectorAll('.pos-cat-btn');
    btns.forEach(function(b) {
      if (b.dataset.category === selectedCategory) {
        b.classList.add('active');
      } else {
        b.classList.remove('active');
      }
    });
  }

  function loadProducts() {
    if (!productGrid) return;
    showLoading(productGrid);
    if (catalogCount) catalogCount.textContent = 'Memuat produk...';

    var params = {};
    if (searchQuery) params.q = searchQuery;
    if (selectedCategory) params.category_id = selectedCategory;

    API.getProducts(params)
      .then(function(products) {
        allProducts = Array.isArray(products) ? products : [];
        productMap = {};
        allProducts.forEach(function(p) {
          productMap[p.id] = p;
        });

        // Sinkronkan sisa stok produk yang sedang ada di keranjang
        syncCartWithLoadedProducts();
        filterAndRenderProducts();
      })
      .catch(function(err) {
        console.error('Gagal memuat produk kasir:', err);
        showError(productGrid, 'Gagal memuat data produk kasir: ' + (err.message || 'Koneksi error'), loadProducts);
        if (catalogCount) catalogCount.textContent = 'Gagal memuat';
      });
  }

  // Sinkronisasi data keranjang kasir jika stok di server berubah
  function syncCartWithLoadedProducts() {
    for (var i = 0; i < posCart.length; i++) {
      var item = posCart[i];
      var liveProd = productMap[item.product_id];
      if (liveProd) {
        item.stock = liveProd.stock;
        item.price = liveProd.price;
        item.name = liveProd.name;
        if (item.quantity > liveProd.stock) {
          item.quantity = liveProd.stock > 0 ? liveProd.stock : 0;
        }
      }
    }
    // Hapus item yang stoknya 0 setelah sync
    posCart = posCart.filter(function(it) { return it.quantity > 0; });
    renderCart();
  }

  function filterAndRenderProducts() {
    if (!productGrid) return;

    var filtered = allProducts;
    if (selectedCategory) {
      filtered = filtered.filter(function(p) {
        return String(p.category_id) === String(selectedCategory);
      });
    }

    if (searchQuery) {
      var q = searchQuery.toLowerCase().trim();
      filtered = filtered.filter(function(p) {
        return (p.name && p.name.toLowerCase().indexOf(q) !== -1) ||
               (p.description && p.description.toLowerCase().indexOf(q) !== -1);
      });
    }

    if (catalogCount) {
      catalogCount.textContent = 'Menampilkan ' + filtered.length + ' produk';
    }

    if (filtered.length === 0) {
      productGrid.innerHTML =
        '<div style="grid-column: 1 / -1; text-align: center; padding: 40px 16px; color: var(--color-text-light);">' +
          '<p style="font-size: 2rem; margin-bottom: 8px;">🌾</p>' +
          '<p style="font-weight: 600;">Tidak ada produk yang cocok.</p>' +
          '<p style="font-size: 0.85rem; margin-top: 4px;">Coba gunakan kata kunci pencarian atau kategori lain.</p>' +
        '</div>';
      return;
    }
  var html = '';
  filtered.forEach(function(product) {
  var isOutOfStock = product.stock <= 0;
  var cardClass = 'pos-prod-card' + (isOutOfStock ? ' out-of-stock' : '');

  var stockBadge = isOutOfStock
    ? '<span class="pos-badge-empty">Stok Habis</span>'
    : '<span class="pos-badge-stock">Stok: ' + product.stock + ' ' + (product.unit || 'kg') + '</span>';

  // Mengubah URL gambar agar mengarah ke backend Go
  var imageUrl = product.image_url || 'img/placeholder.svg';

    if (imageUrl.startsWith('/uploads/')) {
      var backendOrigin = CONFIG.API_BASE.replace(/\/api\/?$/, '');
      imageUrl = backendOrigin + imageUrl;
    }

    html +=
      '<div class="' + cardClass + '" data-id="' + product.id + '" title="' + escapeHtml(product.name) + '">' +
        '<img src="' + escapeHtml(imageUrl) + '" alt="' + escapeHtml(product.name) + '" class="pos-prod-card-thumb" onerror="this.src=\'img/placeholder.svg\'">' +
        '<div class="pos-prod-card-body">' +
          '<div class="pos-prod-title">' + escapeHtml(product.name) + '</div>' +
          '<div class="pos-prod-price">' + formatRupiah(product.price) + ' <span style="font-size: 0.92rem; font-weight: 600; color: #4b5563;">/' + (product.unit || 'kg') + '</span></div>' +
          '<div class="pos-prod-stock">' + stockBadge + '</div>' +
        '</div>' +
      '</div>';
  });

    productGrid.innerHTML = html;
    var cards = productGrid.querySelectorAll('.pos-prod-card');
    cards.forEach(function(card) {
      card.addEventListener('click', function() {
        var pid = parseInt(card.dataset.id, 10);
        var product = productMap[pid];
        if (!product) return;

        if (product.stock <= 0) {
          showToast('Stok ' + product.name + ' habis.', 'warning');
          return;
        }

        addToCart(product, 1);
      });
    });
  }

  // Pencarian dengan Debounce
  if (searchInput) {
    searchInput.addEventListener('input', debounce(function() {
      searchQuery = searchInput.value.trim();
      loadProducts();
    }, 350));

    searchInput.addEventListener('keydown', function(e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        searchQuery = searchInput.value.trim();
        loadProducts();
      }
    });
  }

  if (refreshBtn) {
    refreshBtn.addEventListener('click', function() {
      loadProducts();
      showToast('Katalog produk diperbarui', 'info');
    });
  }

  // 3. PENGELOLAAN KERANJANG KASIR (POS CART)

  function addToCart(product, qtyToAdd) {
    qtyToAdd = qtyToAdd || 1;
    var existingItem = null;

    for (var i = 0; i < posCart.length; i++) {
      if (posCart[i].product_id === product.id) {
        existingItem = posCart[i];
        break;
      }
    }

    if (existingItem) {
      var targetQty = Math.round((existingItem.quantity + qtyToAdd) * 100) / 100;
      if (targetQty > product.stock) {
        showToast('Jumlah ' + product.name + ' mencapai batas stok tersedia (' + product.stock + ' ' + (product.unit || 'kg') + ')', 'warning');
        existingItem.quantity = product.stock;
      } else {
        existingItem.quantity = targetQty;
      }
    } else {
      if (qtyToAdd > product.stock) {
        showToast('Stok tidak mencukupi. Tersedia: ' + product.stock + ' ' + (product.unit || 'kg'), 'warning');
        return;
      }
      posCart.push({
        product_id: product.id,
        slug: product.slug,
        name: product.name,
        price: product.price,
        unit: product.unit || 'kg',
        stock: product.stock,
        quantity: qtyToAdd,
        image_url: product.image_url
      });
    }

    renderCart();
  }

  function updateItemQty(productId, newQty) {
    var item = null;
    var index = -1;
    for (var i = 0; i < posCart.length; i++) {
      if (posCart[i].product_id === productId) {
        item = posCart[i];
        index = i;
        break;
      }
    }
    if (!item) return;

    newQty = parseFloat(newQty);
    if (isNaN(newQty) || newQty <= 0) {
      // Hapus item jika kuantitas 0
      posCart.splice(index, 1);
    } else {
      newQty = Math.round(newQty * 100) / 100;
      if (newQty > item.stock) {
        showToast('Kuantitas melebihi stok (' + item.stock + ' ' + item.unit + ')', 'warning');
        item.quantity = item.stock;
      } else {
        item.quantity = newQty;
      }
    }

    renderCart();
  }

  function removeItemFromCart(productId) {
    posCart = posCart.filter(function(it) {
      return it.product_id !== productId;
    });
    renderCart();
  }

  function clearCart() {
    if (posCart.length === 0) return;
    posCart = [];
    if (cashInput) cashInput.value = '';
    renderCart();
    showToast('Keranjang kasir dikosongkan', 'info');
  }

  if (btnClearCart) {
    btnClearCart.addEventListener('click', function() {
      clearCart();
    });
  }

  function calculateCartTotals() {
    var totalQty = 0;
    var totalPrice = 0;

    posCart.forEach(function(item) {
      totalQty += item.quantity;
      totalPrice += item.price * item.quantity;
    });

    totalQty = Math.round(totalQty * 100) / 100;
    totalPrice = Math.round(totalPrice);

    return {
      totalQty: totalQty,
      totalPrice: totalPrice,
      itemCount: posCart.length
    };
  }

  function renderCart() {
    var totals = calculateCartTotals();

    // Update Badge & Ringkasan
    if (cartCountBadge) {
      cartCountBadge.textContent = totals.itemCount + ' item';
    }
    if (summaryQty) {
      summaryQty.textContent = totals.totalQty + ' kg';
    }
    if (summaryTotalPrice) {
      summaryTotalPrice.textContent = formatRupiah(totals.totalPrice);
    }

    // Render List Items
    if (!cartItemsWrapper) return;

    if (posCart.length === 0) {
      cartItemsWrapper.innerHTML =
        '<div class="pos-cart-empty">' +
          '<p style="font-size: 1.5rem; margin-bottom: 6px;">🛒</p>' +
          '<p>Keranjang kasir masih kosong.</p>' +
          '<p style="font-size: 0.75rem; margin-top: 4px;">Pilih produk di sebelah kiri untuk memulai transaksi.</p>' +
        '</div>';
      updatePaymentCalculation();
      return;
    }

    var html = '';
    posCart.forEach(function(item) {
      var subtotal = Math.round(item.price * item.quantity);
      html +=
        '<div class="pos-cart-item" data-id="' + item.product_id + '">' +
          '<div class="pos-item-meta">' +
            '<div class="pos-item-name" title="' + escapeHtml(item.name) + '">' + escapeHtml(item.name) + '</div>' +
            '<div class="pos-item-price-unit">' + formatRupiah(item.price) + ' / ' + escapeHtml(item.unit) + '</div>' +
          '</div>' +
          '<div class="pos-item-stepper">' +
            '<button type="button" class="pos-step-btn btn-qty-minus" data-id="' + item.product_id + '">-</button>' +
            '<input type="number" class="pos-step-input input-qty" data-id="' + item.product_id + '" value="' + item.quantity + '" min="0.5" max="' + item.stock + '" step="0.5">' +
            '<button type="button" class="pos-step-btn btn-qty-plus" data-id="' + item.product_id + '">+</button>' +
          '</div>' +
          '<div class="pos-item-subtotal">' + formatRupiah(subtotal) + '</div>' +
          '<button type="button" class="pos-item-remove-btn btn-item-remove" data-id="' + item.product_id + '" title="Hapus item">&times;</button>' +
        '</div>';
    });

    cartItemsWrapper.innerHTML = html;

    // Pasang listeners stepper & hapus
    var minusBtns = cartItemsWrapper.querySelectorAll('.btn-qty-minus');
    minusBtns.forEach(function(btn) {
      btn.addEventListener('click', function() {
        var id = parseInt(btn.dataset.id, 10);
        var it = posCart.find(function(x) { return x.product_id === id; });
        if (it) updateItemQty(id, it.quantity - 1);
      });
    });

    var plusBtns = cartItemsWrapper.querySelectorAll('.btn-qty-plus');
    plusBtns.forEach(function(btn) {
      btn.addEventListener('click', function() {
        var id = parseInt(btn.dataset.id, 10);
        var it = posCart.find(function(x) { return x.product_id === id; });
        if (it) updateItemQty(id, it.quantity + 1);
      });
    });

    var qtyInputs = cartItemsWrapper.querySelectorAll('.input-qty');
    qtyInputs.forEach(function(inp) {
      inp.addEventListener('change', function() {
        var id = parseInt(inp.dataset.id, 10);
        updateItemQty(id, inp.value);
      });
    });

    var removeBtns = cartItemsWrapper.querySelectorAll('.btn-item-remove');
    removeBtns.forEach(function(btn) {
      btn.addEventListener('click', function() {
        var id = parseInt(btn.dataset.id, 10);
        removeItemFromCart(id);
      });
    });

    updatePaymentCalculation();
  }

  // 4. PERHITUNGAN PEMBAYARAN TUNAI & KEMBALIAN

  function updatePaymentCalculation() {
    var totals = calculateCartTotals();
    var totalPrice = totals.totalPrice;
    var rawCash = cashInput ? parseFloat(cashInput.value) : 0;
    var cashPaid = (!isNaN(rawCash) && rawCash >= 0) ? rawCash : 0;

    if (!changeBox || !changeAmount || !submitBtn) return;

    if (totalPrice === 0) {
      changeBox.className = 'pos-change-box';
      changeAmount.textContent = 'Rp 0';
      submitBtn.disabled = true;
      if (submitText) submitText.textContent = 'Keranjang Kosong';
      return;
    }

    var change = cashPaid - totalPrice;

    if (cashPaid === 0 && (!cashInput || !cashInput.value)) {
      // Belum ada input uang
      changeBox.className = 'pos-change-box';
      changeAmount.textContent = 'Rp 0';
      submitBtn.disabled = true;
      if (submitText) submitText.textContent = 'Masukkan Uang Pembayaran';
    } else if (change >= 0) {
      // Uang cukup / ada kembalian
      changeBox.className = 'pos-change-box success';
      changeAmount.textContent = formatRupiah(change);
      submitBtn.disabled = false;
      if (submitText) submitText.textContent = 'Proses Transaksi Tunai (' + formatRupiah(totalPrice) + ')';
    } else {
      // Uang kurang
      changeBox.className = 'pos-change-box danger';
      changeAmount.textContent = 'Kurang ' + formatRupiah(Math.abs(change));
      submitBtn.disabled = true;
      if (submitText) submitText.textContent = 'Uang Pembayaran Kurang';
    }
  }

  if (cashInput) {
    cashInput.addEventListener('input', function() {
      updatePaymentCalculation();
    });
  }

  // Tombol Pecahan Uang Cepat
  if (quickCashContainer) {
    quickCashContainer.addEventListener('click', function(e) {
      var btn = e.target.closest('.pos-quick-btn');
      if (!btn) return;

      var totals = calculateCartTotals();
      if (totals.totalPrice === 0) {
        showToast('Pilih produk terlebih dahulu.', 'warning');
        return;
      }

      var action = btn.dataset.action;
      var amount = btn.dataset.amount;

      if (action === 'exact') {
        cashInput.value = totals.totalPrice;
      } else if (amount) {
        var num = parseInt(amount, 10);
        // Jika pecahan lebih kecil dari total tagihan dan kelipatan wajar, set langsung
        cashInput.value = num;
      }

      updatePaymentCalculation();
      cashInput.focus();
    });
  }

  // 5. PROSES TRANSAKSI KASIR (POST /api/cashier/transactions)

  if (submitBtn) {
    submitBtn.addEventListener('click', function() {
      processPOSTransaction();
    });
  }

  function processPOSTransaction() {
    var totals = calculateCartTotals();

    if (posCart.length === 0) {
      showToast('Keranjang kasir masih kosong.', 'warning');
      return;
    }

    var rawCash = cashInput ? parseFloat(cashInput.value) : 0;
    if (isNaN(rawCash) || rawCash < totals.totalPrice) {
      showToast('Uang pembayaran kurang dari total belanja.', 'error');
      if (cashInput) cashInput.focus();
      return;
    }

    var customerName = custNameInput ? custNameInput.value.trim() : '';
    if (!customerName) customerName = 'Pelanggan Umum';

    var customerPhone = custPhoneInput ? custPhoneInput.value.trim() : '';

    var itemsPayload = posCart.map(function(it) {
      return {
        product_id: it.product_id,
        quantity: it.quantity
      };
    });

    var payload = {
      customer_name: customerName,
      customer_phone: customerPhone,
      amount_paid: rawCash,
      items: itemsPayload
    };

    // UI Loading state
    submitBtn.disabled = true;
    if (submitText) submitText.textContent = 'Memproses Transaksi...';

    API.createPOSTransaction(payload)
      .then(function(res) {
        submitBtn.disabled = false;
        if (submitText) submitText.textContent = 'Proses Transaksi Tunai';

        showToast('Transaksi kasir berhasil disimpan! Order #' + res.order_id, 'success');

        // Simpan data transaksi untuk modal cetak struk
        lastCompletedTransaction = {
          order_id: res.order_id,
          total_price: res.total_price !== undefined ? res.total_price : totals.totalPrice,
          amount_paid: res.amount_paid !== undefined ? res.amount_paid : rawCash,
          change_amount: res.change_amount !== undefined ? res.change_amount : (rawCash - totals.totalPrice),
          customer_name: customerName,
          cashier_name: (currentUser && currentUser.name) ? currentUser.name : 'Kasir',
          created_at: new Date().toISOString(),
          items: JSON.parse(JSON.stringify(posCart)) // Salinan keranjang
        };

        // Buka modal cetak struk
        showReceiptModal(lastCompletedTransaction);

        // Reset keranjang kasir
        posCart = [];
        if (custNameInput) custNameInput.value = '';
        if (custPhoneInput) custPhoneInput.value = '';
        if (cashInput) cashInput.value = '';
        renderCart();

        // Segarkan data produk dari database agar perubahan stok terbaru tampil di katalog
        loadProducts();
      })
      .catch(function(err) {
        submitBtn.disabled = false;
        updatePaymentCalculation();

        var errMsg = (err && err.body && err.body.error) ? err.body.error : (err && err.message ? err.message : 'Gagal memproses transaksi kasir.');
        showToast('Transaksi Gagal: ' + errMsg, 'error');

        // Jika terjadi konflik stok (409), refresh produk agar kasir melihat stok terkini
        if (err && err.status === 409) {
          loadProducts();
        } else if (err && (err.status === 401 || err.status === 403)) {
          showAuthModal('Sesi login kasir telah kedaluwarsa. Silakan login kembali.');
        }
      });
  }

  // 6. MODAL STRUK TRANSAKSI & CETAK

  function showReceiptModal(tx) {
    if (!receiptModal || !tx) return;

    var storeTitleEl = document.querySelector('.receipt-store-title');
    if (storeTitleEl && typeof CONFIG !== 'undefined' && CONFIG.STORE_NAME) {
      storeTitleEl.textContent = '🌾 ' + CONFIG.STORE_NAME.toUpperCase();
    }

    if (recOrderId) recOrderId.textContent = '#' + tx.order_id;
    if (recDate) recDate.textContent = formatDate(tx.created_at);
    if (recCashier) recCashier.textContent = tx.cashier_name || 'Kasir';
    if (recCustomer) recCustomer.textContent = tx.customer_name || 'Pelanggan Umum';

    if (recItemsBody) {
      var html = '';
      tx.items.forEach(function(it) {
        var subtotal = Math.round(it.price * it.quantity);
        html +=
          '<tr>' +
            '<td style="text-align: left;">' +
              '<div>' + escapeHtml(it.name) + '</div>' +
              '<div style="font-size: 0.7rem; color: #555;">@ ' + formatRupiah(it.price) + '</div>' +
            '</td>' +
            '<td style="text-align: center; vertical-align: top;">' + it.quantity + ' ' + (it.unit || 'kg') + '</td>' +
            '<td style="text-align: right; vertical-align: top;">' + formatRupiah(subtotal) + '</td>' +
          '</tr>';
      });
      recItemsBody.innerHTML = html;
    }

    if (recTotalPrice) recTotalPrice.textContent = formatRupiah(tx.total_price);
    if (recAmountPaid) recAmountPaid.textContent = formatRupiah(tx.amount_paid);
    if (recChangeAmount) recChangeAmount.textContent = formatRupiah(tx.change_amount);

    receiptModal.classList.add('show');
  }

  function hideReceiptModal() {
    if (receiptModal) receiptModal.classList.remove('show');
    if (searchInput) searchInput.focus();
  }

  if (receiptCloseBtn) {
    receiptCloseBtn.addEventListener('click', hideReceiptModal);
  }

  if (receiptBtnNew) {
    receiptBtnNew.addEventListener('click', hideReceiptModal);
  }

  if (receiptBtnPrint) {
    receiptBtnPrint.addEventListener('click', function() {
      window.print();
    });
  }

  // Tutup modal jika klik di backdrop luar
  window.addEventListener('click', function(e) {
    if (e.target === receiptModal) {
      hideReceiptModal();
    }
  });

  // 7. STARTUP CHECK
  checkCashierAuth();

});
