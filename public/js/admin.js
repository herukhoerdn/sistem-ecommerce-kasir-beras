// Dashboard Admin (admin.html) - Toko Beras Ummi Hj. Lilis
document.addEventListener('DOMContentLoaded', function() {
  'use strict';

  // State
  var currentStatusFilter = '';
  var currentSearchQuery = '';
  var currentSort = 'newest';
  var allOrdersCache = [];
  var productMap = {};
  var notifPollingTimer = null;

  // DOM Elements
  var ordersContainer = document.getElementById('orders-container');
  var adminTabs = document.getElementById('admin-tabs');
  var orderSearchInput = document.getElementById('order-search-input');
  var orderSortSelect = document.getElementById('order-sort-select');
  var btnDateFilter = document.getElementById('btn-date-filter');
  var statTotalCount = document.getElementById('stat-total-count');
  var statActionCount = document.getElementById('stat-action-count');
  var pageInfoCount = document.getElementById('page-info-count');

  var notifBtn = document.getElementById('notif-toggle-btn');
  var notifBadge = document.getElementById('notif-badge');
  var notifPanel = document.getElementById('notif-panel');
  var notifPanelClose = document.getElementById('notif-panel-close');
  var notifListContainer = document.getElementById('notif-list-container');
  var logoutBtn = document.getElementById('logout-btn');

  // Modals
  var authModalOverlay = document.getElementById('auth-modal-overlay');
  var authForm = document.getElementById('auth-form');
  var adminEmailInput = document.getElementById('admin-email-input');
  var adminPasswordInput = document.getElementById('admin-password-input');
  var authSubmitBtn = document.getElementById('auth-submit-btn');
  var authErrorMsg = document.getElementById('auth-error-msg');

  var orderModalOverlay = document.getElementById('order-modal-overlay');
  var orderModalTitle = document.getElementById('order-modal-title');
  var orderModalBody = document.getElementById('order-modal-body');
  var orderModalClose = document.getElementById('order-modal-close');

  var confirmModalOverlay = document.getElementById('confirm-modal-overlay');
  var confirmModalTitle = document.getElementById('confirm-modal-title');
  var confirmModalBody = document.getElementById('confirm-modal-body');
  var confirmModalClose = document.getElementById('confirm-modal-close');
  var confirmBtnCancel = document.getElementById('confirm-btn-cancel');
  var confirmBtnOk = document.getElementById('confirm-btn-ok');
  var confirmResolver = null;

  var welcomeModalOverlay = document.getElementById('welcome-modal-overlay');
  var welcomeModalCloseBtn = document.getElementById('welcome-modal-close-btn');
  // 1. AUTENTIKASI ADMIN (JWT)
  function checkAuth() {
    var token = sessionStorage.getItem('admin_token');
    if (!token || !token.trim()) {
      showAuthModal();
    } else {
      hideAuthModal();
      initDashboard();
    }
  }

  function showAuthModal(errorText) {
    if (authErrorMsg) {
      if (errorText) {
        authErrorMsg.textContent = errorText;
        authErrorMsg.classList.add('show');
      } else {
        authErrorMsg.classList.remove('show');
      }
    }
    if (adminPasswordInput) {
      adminPasswordInput.value = '';
    }
    if (authModalOverlay) authModalOverlay.classList.add('show');
    setTimeout(function() {
      if (adminEmailInput) adminEmailInput.focus();
    }, 100);
  }

  function hideAuthModal() {
    if (authModalOverlay) authModalOverlay.classList.remove('show');
  }

  if (authForm) {
    authForm.addEventListener('submit', function(e) {
      e.preventDefault();
      var email = adminEmailInput ? adminEmailInput.value.trim() : '';
      var password = adminPasswordInput ? adminPasswordInput.value : '';

      if (!email || !password) {
        showAuthModal('Email dan password wajib diisi.');
        return;
      }

      if (authSubmitBtn) {
        authSubmitBtn.disabled = true;
        authSubmitBtn.textContent = 'Memverifikasi...';
      }

      API.login(email, password)
        .then(function(res) {
          if (authSubmitBtn) {
            authSubmitBtn.disabled = false;
            authSubmitBtn.textContent = 'Masuk ke Dashboard';
          }

          if (res && res.token) {
            sessionStorage.setItem('admin_token', res.token);
            if (res.user && res.user.role) {
              sessionStorage.setItem('admin_role', res.user.role);
            }
            sessionStorage.setItem('show_admin_welcome_popup', 'true');
            hideAuthModal();
            initDashboard();
          } else {
            showAuthModal('Gagal login: Token tidak diterima dari server.');
          }
        })
        .catch(function(err) {
          if (authSubmitBtn) {
            authSubmitBtn.disabled = false;
            authSubmitBtn.textContent = 'Masuk ke Dashboard';
          }
          var msg = (err && err.body && err.body.error) ? err.body.error : (err && err.message ? err.message : 'Login gagal. Periksa email dan password Anda.');
          showAuthModal(msg);
        });
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', function() {
      sessionStorage.removeItem('admin_token');
      sessionStorage.removeItem('admin_role');
      sessionStorage.removeItem('admin_user');
      stopNotifPolling();
      if (ordersContainer) ordersContainer.innerHTML = '';
      showAuthModal('Anda telah keluar.');

      window.location.href = 'login.html';
    });
  }

  function handleApiError(err, retryFn) {
    if (err && (err.status === 401 || err.status === 403)) {
      sessionStorage.removeItem('admin_token');
      sessionStorage.removeItem('admin_role');
      stopNotifPolling();
      showAuthModal('Sesi tidak valid atau telah kedaluwarsa. Silakan login kembali.');
      return;
    }

    var message = (err && err.body && err.body.error) ? err.body.error : (err && err.message ? err.message : 'Terjadi kesalahan sistem.');
    if (retryFn && ordersContainer) {
      showError(ordersContainer, message, retryFn);
    } else {
      showToast(message, 'error');
    }
  }

  // Pop Up Selamat Datang Admin
  function checkWelcomePopup() {
    try {
      var shouldShow = sessionStorage.getItem('show_admin_welcome_popup');
      if (shouldShow === 'true' && welcomeModalOverlay) {
        sessionStorage.removeItem('show_admin_welcome_popup');
        welcomeModalOverlay.classList.add('show');
      }
    } catch (e) {
      console.warn('Gagal membaca sessionStorage:', e);
    }
  }

  if (welcomeModalCloseBtn && welcomeModalOverlay) {
    welcomeModalCloseBtn.addEventListener('click', function() {
      welcomeModalOverlay.classList.remove('show');
    });
    welcomeModalOverlay.addEventListener('click', function(e) {
      if (e.target === welcomeModalOverlay) {
        welcomeModalOverlay.classList.remove('show');
      }
    });
  }
  // 2. INISIALISASI DASHBOARD
  function initDashboard() {
    checkWelcomePopup();

    // 1. Muat data produk untuk pemetaan ID ke nama
    API.getProducts({ limit: 100 }).then(function(products) {
      productMap = {};
      for (var i = 0; i < products.length; i++) {
        productMap[products[i].id] = products[i].name;
      }
    }).catch(function(e) {
      console.warn('Gagal memuat peta produk:', e);
    });

    // 2. Muat daftar pesanan
    loadOrders();

    // 3. Muat notifikasi & mulai polling berkala
    loadNotifications();
    startNotifPolling();
  }
  // 3. DAFTAR PESANAN & TAB FILTER
  if (adminTabs) {
    adminTabs.addEventListener('click', function(e) {
      var target = e.target.closest('.admin-tab');
      if (!target) return;

      var allTabs = adminTabs.querySelectorAll('.admin-tab');
      allTabs.forEach(function(t) { t.classList.remove('active'); });
      target.classList.add('active');

      currentStatusFilter = target.getAttribute('data-status') || '';
      applyFilterAndRender();
    });
  }

  // Search input live filter
  if (orderSearchInput) {
    orderSearchInput.addEventListener('input', function() {
      currentSearchQuery = this.value.trim().toLowerCase();
      applyFilterAndRender();
    });
  }

  // Sort dropdown
  if (orderSortSelect) {
    orderSortSelect.addEventListener('change', function() {
      currentSort = this.value;
      applyFilterAndRender();
    });
  }

  // Date filter dialog button
  if (btnDateFilter) {
    btnDateFilter.addEventListener('click', function() {
      showToast('Menampilkan seluruh data transaksi pesanan terkini.', 'info');
    });
  }

  function loadOrders() {
    showLoading(ordersContainer);

    // Ambil semua pesanan dari backend
    API.getAdminOrders('').then(function(orders) {
      allOrdersCache = orders || [];
      updateOrderCounters(allOrdersCache);
      applyFilterAndRender();
    }).catch(function(err) {
      handleApiError(err, function() {
        loadOrders();
      });
    });
  }

  /**
   * Update statistik dan counter pada tab
   */
  function updateOrderCounters(orders) {
    var counts = {
      all: orders.length,
      pending: 0,
      paid: 0,
      shipped: 0,
      selesai: 0,
      dibatalkan: 0
    };

    var actionCount = 0;

    for (var i = 0; i < orders.length; i++) {
      var st = (orders[i].status || '').toLowerCase();
      if (counts[st] !== undefined) {
        counts[st]++;
      }
      if (st === 'pending' || st === 'paid') {
        actionCount++;
      }
    }

    // Set stat chips
    if (statTotalCount) statTotalCount.textContent = counts.all;
    if (statActionCount) statActionCount.textContent = actionCount;

    // Set counts in tabs
    var elAll = document.getElementById('count-semua');
    if (elAll) elAll.textContent = counts.all;
    var elPending = document.getElementById('count-pending');
    if (elPending) elPending.textContent = counts.pending;
    var elPaid = document.getElementById('count-paid');
    if (elPaid) elPaid.textContent = counts.paid;
    var elShipped = document.getElementById('count-shipped');
    if (elShipped) elShipped.textContent = counts.shipped;
    var elSelesai = document.getElementById('count-selesai');
    if (elSelesai) elSelesai.textContent = counts.selesai;
    var elDibatalkan = document.getElementById('count-dibatalkan');
    if (elDibatalkan) elDibatalkan.textContent = counts.dibatalkan;
  }

  /**
   * Filter, sort, dan render pesanan
   */
  function applyFilterAndRender() {
    var filtered = allOrdersCache.slice();

    // 1. Filter status
    if (currentStatusFilter) {
      filtered = filtered.filter(function(ord) {
        return (ord.status || '').toLowerCase() === currentStatusFilter.toLowerCase();
      });
    }

    // 2. Filter search query (nomor nota atau nama pelanggan)
    if (currentSearchQuery) {
      filtered = filtered.filter(function(ord) {
        var idStr = '#' + ord.id;
        var nameStr = (ord.customer_name || '').toLowerCase();
        return idStr.indexOf(currentSearchQuery) !== -1 ||
               String(ord.id).indexOf(currentSearchQuery) !== -1 ||
               nameStr.indexOf(currentSearchQuery) !== -1;
      });
    }

    // 3. Sorting
    if (currentSort === 'newest') {
      filtered.sort(function(a, b) {
        return new Date(b.created_at) - new Date(a.created_at);
      });
    } else if (currentSort === 'oldest') {
      filtered.sort(function(a, b) {
        return new Date(a.created_at) - new Date(b.created_at);
      });
    } else if (currentSort === 'highest') {
      filtered.sort(function(a, b) {
        return (b.total_price || 0) - (a.total_price || 0);
      });
    } else if (currentSort === 'lowest') {
      filtered.sort(function(a, b) {
        return (a.total_price || 0) - (b.total_price || 0);
      });
    }

    renderOrders(filtered);
  }

  function getWireframeStatusBadge(status) {
    status = (status || '').toLowerCase();
    if (status === 'pending') {
      return '<span class="badge-status menunggu">MENUNGGU PEMBAYARAN</span>';
    } else if (status === 'paid') {
      return '<span class="badge-status dibayar">DIBAYAR</span>';
    } else if (status === 'shipped') {
      return '<span class="badge-status dikirim">DIKIRIM</span>';
    } else if (status === 'selesai') {
      return '<span class="badge-status selesai">SELESAI</span>';
    } else if (status === 'dibatalkan') {
      return '<span class="badge-status dibatalkan">DIBATALKAN</span>';
    }
    return '<span class="badge-status">' + escapeHtml(status.toUpperCase()) + '</span>';
  }

  function renderOrders(orders) {
    // Update footer info
    if (pageInfoCount) {
      if (orders.length === 0) {
        pageInfoCount.textContent = 'Menampilkan 0 pesanan';
      } else {
        pageInfoCount.textContent = 'Menampilkan 1 - ' + orders.length + ' dari ' + orders.length + ' pesanan';
      }
    }

    if (!orders || orders.length === 0) {
      var filterLabel = currentStatusFilter ? ' dengan status "' + getStatusText(currentStatusFilter) + '"' : '';
      if (currentSearchQuery) filterLabel += ' yang cocok dengan pencarian';
      ordersContainer.innerHTML =
        '<div class="empty-state" style="background: #ffffff; border-radius: 8px; padding: 48px 16px; border: 1px solid #e5e7eb; text-align: center;">' +
          '<div style="font-size: 2.5rem; margin-bottom: 8px;">📋</div>' +
          '<p style="font-size: 0.95rem; font-weight: 600; color: #4b5563;">Tidak ada pesanan' + escapeHtml(filterLabel) + '</p>' +
        '</div>';
      return;
    }

    var html =
      '<div class="admin-table-container">' +
        '<table class="admin-table">' +
          '<thead>' +
            '<tr>' +
              '<th style="width: 10%;">NOMOR</th>' +
              '<th style="width: 15%;">TANGGAL</th>' +
              '<th style="width: 30%;">PELANGGAN</th>' +
              '<th style="width: 18%;">TOTAL</th>' +
              '<th style="width: 17%;">STATUS</th>' +
              '<th style="width: 10%; text-align: center;">AKSI</th>' +
            '</tr>' +
          '</thead>' +
          '<tbody>';

    for (var i = 0; i < orders.length; i++) {
      var order = orders[i];
      html +=
        '<tr>' +
          '<td><strong class="order-num-link">#' + escapeHtml(String(order.id)) + '</strong></td>' +
          '<td>' + formatDateShort(order.created_at) + '</td>' +
          '<td>' + escapeHtml(order.customer_name || 'Pelanggan Umum') + '</td>' +
          '<td>' + formatRupiah(order.total_price) + '</td>' +
          '<td>' + getWireframeStatusBadge(order.status) + '</td>' +
          '<td style="text-align: center;">' +
            '<button type="button" class="btn-action-detail" data-order-id="' + order.id + '">Detail</button>' +
          '</td>' +
        '</tr>';
    }

    html +=
          '</tbody>' +
        '</table>' +
      '</div>';

    ordersContainer.innerHTML = html;

    // Pasang listener klik tombol detail
    var detailBtns = ordersContainer.querySelectorAll('.btn-action-detail');
    detailBtns.forEach(function(btn) {
      btn.addEventListener('click', function(e) {
        e.stopPropagation();
        var id = this.getAttribute('data-order-id');
        if (id) openOrderDetail(id);
      });
    });

    // Baris tabel juga dapat diklik untuk kenyamanan
    var rows = ordersContainer.querySelectorAll('tbody tr');
    rows.forEach(function(row) {
      row.style.cursor = 'pointer';
      row.addEventListener('click', function(e) {
        if (e.target.closest('.btn-action-detail')) return;
        var btn = this.querySelector('.btn-action-detail');
        if (btn) {
          var id = btn.getAttribute('data-order-id');
          if (id) openOrderDetail(id);
        }
      });
    });
  }
  // 4. DETAIL PESANAN MODAL
  function openOrderDetail(orderId) {
    if (!orderModalOverlay) return;
    orderModalOverlay.classList.add('show');
    showLoading(orderModalBody);
    if (orderModalTitle) orderModalTitle.textContent = 'Detail Pesanan #' + orderId;

    var parsedId = isNaN(orderId) ? orderId : parseInt(orderId, 10);

    Promise.all([
      API.getOrder(parsedId),
      API.getOrderItems(parsedId).catch(function() { return []; })
    ]).then(function(results) {
      var order = results[0];
      var items = results[1] || [];
      renderOrderDetailContent(order, items);
    }).catch(function(err) {
      handleApiError(err);
      orderModalBody.innerHTML =
        '<div class="error-state">' +
          '<p class="error-message">Gagal memuat detail pesanan.</p>' +
          '<button class="btn btn-secondary modal-error-close">Tutup</button>' +
        '</div>';
      var errClose = orderModalBody.querySelector('.modal-error-close');
      if (errClose) {
        errClose.addEventListener('click', closeOrderModal);
      }
    });
  }

  function renderOrderDetailContent(order, items) {
    var html =
      // Info status & tanggal
      '<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 8px;">' +
        '<span style="font-size: 0.85rem; color: #6b7280;">' + formatDate(order.created_at) + '</span>' +
        '<div>' + getWireframeStatusBadge(order.status) + '</div>' +
      '</div>' +

      // Data Pelanggan & Pengiriman
      '<div style="margin-bottom: 20px; background: #fafafa; border: 1px solid #e5e7eb; border-radius: 8px; padding: 14px 16px;">' +
        '<h3 style="font-size: 0.95rem; font-weight: 800; margin: 0 0 10px 0; color: #1e3a29;">' +
          'Data Pelanggan & Pengiriman' +
        '</h3>' +
        '<div class="info-row" style="display: flex; justify-content: space-between; padding: 4px 0; font-size: 0.88rem;">' +
          '<span class="info-label" style="color: #6b7280;">Nama Pelanggan</span>' +
          '<strong class="info-value">' + escapeHtml(order.customer_name || '-') + '</strong>' +
        '</div>' +
        '<div class="info-row" style="display: flex; justify-content: space-between; padding: 4px 0; font-size: 0.88rem;">' +
          '<span class="info-label" style="color: #6b7280;">Nomor WhatsApp / HP</span>' +
          '<span class="info-value">' + escapeHtml(order.customer_phone || '-') + '</span>' +
        '</div>' +
        '<div class="info-row" style="display: flex; justify-content: space-between; padding: 4px 0; font-size: 0.88rem;">' +
          '<span class="info-label" style="color: #6b7280;">Alamat Pengiriman</span>' +
          '<span class="info-value" style="max-width: 60%; text-align: right; word-break: break-word;">' + escapeHtml(order.shipping_address || '-') + '</span>' +
        '</div>' +
        '<div class="info-row" style="display: flex; justify-content: space-between; padding: 4px 0; font-size: 0.88rem;">' +
          '<span class="info-label" style="color: #6b7280;">Metode Pembayaran</span>' +
          '<span class="info-value" style="font-weight: 600;">' + escapeHtml(order.payment_method ? (order.payment_method.toUpperCase()) : 'TRANSFER') + '</span>' +
        '</div>' +
        (order.paid_at ? (
          '<div class="info-row" style="display: flex; justify-content: space-between; padding: 4px 0; font-size: 0.88rem;">' +
            '<span class="info-label" style="color: #6b7280;">Waktu Pembayaran</span>' +
            '<span class="info-value">' + formatDate(order.paid_at) + '</span>' +
          '</div>'
        ) : '') +
      '</div>' +

      // Rincian Produk
      '<div style="margin-bottom: 20px;">' +
        '<h3 style="font-size: 0.95rem; font-weight: 800; margin: 0 0 10px 0; color: #1e3a29;">' +
          'Rincian Produk' +
        '</h3>' +
        '<div style="border: 1px solid #e5e7eb; border-radius: 8px; padding: 8px 12px; background: #ffffff;">';

    if (!items || items.length === 0) {
      html += '<p style="font-size: 0.85rem; color: #6b7280;">Tidak ada rincian item.</p>';
    } else {
      for (var i = 0; i < items.length; i++) {
        var item = items[i];
        var name = productMap[item.product_id] || ('Produk #' + item.product_id);
        var subtotal = item.price_at_order * item.quantity;
        html +=
          '<div class="checkout-item" style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px dashed #e5e7eb;">' +
            '<div class="checkout-item-name">' +
              '<strong>' + escapeHtml(name) + '</strong>' +
              '<div style="font-size: 0.8rem; color: #6b7280;">' +
                item.quantity + ' &times; ' + formatRupiah(item.price_at_order) +
              '</div>' +
            '</div>' +
            '<div class="checkout-item-detail">' +
              '<strong>' + formatRupiah(subtotal) + '</strong>' +
            '</div>' +
          '</div>';
      }
    }

    html +=
        '</div>' +
        // Total
        '<div style="display: flex; justify-content: space-between; font-size: 1.1rem; font-weight: 800; margin-top: 12px; padding: 8px 0; border-top: 2px solid #e5e7eb;">' +
          '<span>Total Tagihan</span>' +
          '<span style="color: #2d6a4f;">' + formatRupiah(order.total_price) + '</span>' +
        '</div>' +
      '</div>';

    // Bagian Aksi Berdasarkan Status
    if (order.status === 'paid') {
      html +=
        '<div class="modal-actions" style="display: flex; gap: 8px; justify-content: flex-end; margin-top: 16px;">' +
          '<button class="btn btn-primary" id="btn-ship-order">Kirim Pesanan</button>' +
          // '<button class="btn btn-danger" id="btn-cancel-order">Batalkan Pesanan</button>' +
        '</div>';
        // '<p style="font-size: 0.78rem; color: #6b7280; margin-top: 8px; text-align: right;">' +
        //   'Catatan: Pengembalian dana dilakukan manual lewat dashboard pembayaran.' +
        // '</p>';
    } else if (order.status === 'shipped') {
      html +=
        '<div class="modal-actions" style="display: flex; justify-content: flex-end; margin-top: 16px;">' +
          '<button class="btn btn-primary" id="btn-complete-order">Tandai Selesai</button>' +
        '</div>';
    } else {
      html +=
        '<div class="modal-actions" style="display: flex; justify-content: flex-end; margin-top: 16px;">' +
          '<button class="btn btn-secondary" id="btn-close-detail">Tutup</button>' +
        '</div>';
    }

    orderModalBody.innerHTML = html;

    // Pasang Event Tombol Aksi
    var btnShip = document.getElementById('btn-ship-order');
    if (btnShip) {
      btnShip.addEventListener('click', function() {
        performStatusUpdate(order.id, 'shipped');
      });
    }

    // var btnCancel = document.getElementById('btn-cancel-order');
    // if (btnCancel) {
    //   btnCancel.addEventListener('click', function() {
    //     showConfirmDialog(
    //       'Batalkan Pesanan',
    //       'Apakah Anda yakin ingin membatalkan pesanan #' + order.id + ' dan mengembalikan stok barang?',
    //       'Ya, Batalkan Pesanan',
    //       true
    //     ).then(function(confirmed) {
    //       if (confirmed) {
    //         performStatusUpdate(order.id, 'dibatalkan');
    //       }
    //     });
    //   });
    // }

    var btnComplete = document.getElementById('btn-complete-order');
    if (btnComplete) {
      btnComplete.addEventListener('click', function() {
        showConfirmDialog(
          'Selesaikan Pesanan',
          'Tandai pesanan #' + order.id + ' sebagai selesai?',
          'Tandai Selesai',
          false
        ).then(function(confirmed) {
          if (confirmed) {
            performStatusUpdate(order.id, 'selesai');
          }
        });
      });
    }

    var btnClose = document.getElementById('btn-close-detail');
    if (btnClose) {
      btnClose.addEventListener('click', closeOrderModal);
    }
  }

  function performStatusUpdate(id, newStatus) {
    var actionBtns = orderModalBody.querySelectorAll('button');
    actionBtns.forEach(function(b) { b.disabled = true; });

    API.updateOrderStatus(id, newStatus).then(function() {
      showToast('Status pesanan #' + id + ' berhasil diubah menjadi ' + getStatusText(newStatus) + '.', 'success');
      closeOrderModal();
      loadOrders();
    }).catch(function(err) {
      actionBtns.forEach(function(b) { b.disabled = false; });
      if (err && err.status === 409) {
        showToast('Perubahan status tidak diizinkan.', 'error');
      } else {
        handleApiError(err);
      }
    });
  }

  function closeOrderModal() {
    if (orderModalOverlay) orderModalOverlay.classList.remove('show');
  }

  if (orderModalClose) {
    orderModalClose.addEventListener('click', closeOrderModal);
  }

  if (orderModalOverlay) {
    orderModalOverlay.addEventListener('click', function(e) {
      if (e.target === orderModalOverlay) {
        closeOrderModal();
      }
    });
  }
  // 5. KONFIRMASI DIALOG
  function showConfirmDialog(title, message, okText, isDanger) {
    confirmModalTitle.textContent = title || 'Konfirmasi';
    confirmModalBody.innerHTML = message || 'Apakah Anda yakin?';
    confirmBtnOk.textContent = okText || 'Lanjutkan';

    if (isDanger) {
      confirmBtnOk.className = 'btn btn-danger';
    } else {
      confirmBtnOk.className = 'btn btn-primary';
    }

    confirmModalOverlay.classList.add('show');

    return new Promise(function(resolve) {
      confirmResolver = resolve;
    });
  }

  function resolveConfirm(result) {
    confirmModalOverlay.classList.remove('show');
    if (confirmResolver) {
      var fn = confirmResolver;
      confirmResolver = null;
      fn(result);
    }
  }

  if (confirmBtnOk) {
    confirmBtnOk.addEventListener('click', function() {
      resolveConfirm(true);
    });
  }

  if (confirmBtnCancel) {
    confirmBtnCancel.addEventListener('click', function() {
      resolveConfirm(false);
    });
  }

  if (confirmModalClose) {
    confirmModalClose.addEventListener('click', function() {
      resolveConfirm(false);
    });
  }

  if (confirmModalOverlay) {
    confirmModalOverlay.addEventListener('click', function(e) {
      if (e.target === confirmModalOverlay) {
        resolveConfirm(false);
      }
    });
  }
  // 6. PANEL NOTIFIKASI
  function toggleNotifPanel() {
    if (notifPanel) notifPanel.classList.toggle('show');
  }

  function closeNotifPanel() {
    if (notifPanel) notifPanel.classList.remove('show');
  }

  if (notifBtn) {
    notifBtn.addEventListener('click', function(e) {
      e.stopPropagation();
      toggleNotifPanel();
    });
  }

  if (notifPanelClose) {
    notifPanelClose.addEventListener('click', function() {
      closeNotifPanel();
    });
  }

  document.addEventListener('click', function(e) {
    if (notifPanel && notifBtn && !notifPanel.contains(e.target) && !notifBtn.contains(e.target)) {
      closeNotifPanel();
    }
  });

  function loadNotifications() {
    API.getNotifications(true).then(function(notifications) {
      renderNotifications(notifications || []);
    }).catch(function(e) {
      console.warn('Gagal memuat notifikasi:', e);
    });
  }

  function renderNotifications(notifications) {
    var count = notifications.length;
    if (count > 0 && notifBadge) {
      notifBadge.textContent = count > 99 ? '99+' : count;
      notifBadge.style.display = 'inline-flex';
    } else if (notifBadge) {
      notifBadge.style.display = 'none';
    }

    if (count === 0) {
      if (notifListContainer) notifListContainer.innerHTML = '<div class="notif-empty">Tidak ada notifikasi baru</div>';
      return;
    }

    var html = '';
    for (var i = 0; i < notifications.length; i++) {
      var n = notifications[i];
      html +=
        '<div class="notif-item ' + (n.is_read ? '' : 'unread') + '" data-notif-id="' + n.id + '" data-order-id="' + n.order_id + '">' +
          '<div class="notif-message">' + escapeHtml(n.message) + '</div>' +
          '<div class="notif-time">' + formatDate(n.created_at) + '</div>' +
        '</div>';
    }

    if (notifListContainer) notifListContainer.innerHTML = html;

    // Listener klik item notifikasi
    var items = notifListContainer.querySelectorAll('.notif-item');
    items.forEach(function(item) {
      item.addEventListener('click', function() {
        var notifId = parseInt(this.getAttribute('data-notif-id'), 10);
        var orderId = parseInt(this.getAttribute('data-order-id'), 10);

        API.markNotificationRead(notifId).then(function() {
          loadNotifications();
        }).catch(function(e) {
          console.warn('Gagal menandai notifikasi dibaca:', e);
        });

        closeNotifPanel();
        if (orderId) {
          openOrderDetail(orderId);
        }
      });
    });
  }

  function startNotifPolling() {
    stopNotifPolling();
    var interval = (typeof CONFIG !== 'undefined' && CONFIG.ADMIN_POLLING_INTERVAL) ? CONFIG.ADMIN_POLLING_INTERVAL : 10000;
    notifPollingTimer = setInterval(function() {
      loadNotifications();
    }, interval);
  }

  function stopNotifPolling() {
    if (notifPollingTimer) {
      clearInterval(notifPollingTimer);
      notifPollingTimer = null;
    }
  }

  window.addEventListener('beforeunload', stopNotifPolling);

  // Jalankan pengecekan auth saat mulai
  checkAuth();
});
