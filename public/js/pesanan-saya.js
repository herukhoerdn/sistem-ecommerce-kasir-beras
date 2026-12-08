// Halaman Pesanan Saya (pesanan-saya.html) - Toko Beras UMMI
document.addEventListener('DOMContentLoaded', function() {
  'use strict';

  // 1. Wajibkan login pelanggan sebelum mengakses Pesanan Saya
  if (typeof requireCustomerAuth === 'function' && !requireCustomerAuth()) {
    return;
  }

  // DOM Elements
  var container = document.getElementById('my-orders-container');
  var countBadge = document.getElementById('orders-count-badge');
  var profileNameEl = document.getElementById('profile-customer-name');
  var storeNameEl = document.getElementById('header-store-name');
  var logoutBtn = document.getElementById('btn-logout-customer');

  // Modal Konfirmasi Penerimaan
  var modalOverlay = document.getElementById('confirm-received-modal-overlay');
  var modalCloseBtn = document.getElementById('confirm-received-close');
  var modalCancelBtn = document.getElementById('confirm-received-cancel');
  var modalOkBtn = document.getElementById('confirm-received-ok');
  var modalOrderInfoEl = document.getElementById('confirm-received-order-info');

  // State
  var ordersState = [];
  var itemsByOrderId = {};
  var productMap = {};
  var pendingConfirmOrderId = null;
  var isConfirmSubmitting = false;
  var inFlightOrderIds = {};

  // 2. Inisialisasi Header & Profil Pelanggan
  function initHeaderInfo() {
    if (typeof CONFIG !== 'undefined' && CONFIG.STORE_NAME) {
      document.title = 'Pesanan Saya - ' + CONFIG.STORE_NAME;
      if (storeNameEl) {
        storeNameEl.textContent = CONFIG.STORE_NAME;
      }
    }

    try {
      var rawUser = sessionStorage.getItem('customer_user');
      if (rawUser) {
        var user = JSON.parse(rawUser);
        if (user && user.name && profileNameEl) {
          profileNameEl.textContent = user.name;
        }
      }
    } catch (e) {}

    if (typeof updateCartBadge === 'function') {
      updateCartBadge();
    }

    if (logoutBtn) {
      logoutBtn.addEventListener('click', function() {
        try {
          sessionStorage.removeItem('customer_token');
          sessionStorage.removeItem('customer_user');
          localStorage.removeItem('cart');
          localStorage.removeItem('cart_guest');
        } catch (e) {}
        if (typeof showToast === 'function') {
          showToast('Anda telah keluar.', 'info');
        }
        setTimeout(function() {
          window.location.href = 'login-pelanggan.html';
        }, 700);
      });
    }
  }

  // 3. Helper Ikon & Mapping Status Pesanan
  function getStatusMeta(status) {
    var key = String(status || '').toLowerCase();
    var map = {
      pending: {
        label: 'Menunggu Pembayaran',
        cls: 'status-pending',
        iconSvg:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            '<circle cx="12" cy="12" r="9"></circle>' +
            '<polyline points="12 7 12 12 15 14"></polyline>' +
          '</svg>'
      },
      paid: {
        label: 'Sedang Diproses',
        cls: 'status-paid',
        iconSvg:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"></path>' +
            '<path d="m3.3 7 8.7 5 8.7-5"></path>' +
            '<path d="M12 22V12"></path>' +
          '</svg>'
      },
      shipped: {
        label: 'Sedang Dikirim',
        cls: 'status-shipped',
        iconSvg:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"></path>' +
            '<path d="M15 18H9"></path>' +
            '<path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"></path>' +
            '<circle cx="17" cy="18" r="2"></circle>' +
            '<circle cx="7" cy="18" r="2"></circle>' +
          '</svg>'
      },
      selesai: {
        label: 'Pesanan Selesai',
        cls: 'status-selesai',
        iconSvg:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>' +
            '<polyline points="22 4 12 14.01 9 11.01"></polyline>' +
          '</svg>'
      },
      dibatalkan: {
        label: 'Dibatalkan',
        cls: 'status-dibatalkan',
        iconSvg:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            '<circle cx="12" cy="12" r="9"></circle>' +
            '<path d="m15 9-6 6"></path>' +
            '<path d="m9 9 6 6"></path>' +
          '</svg>'
      }
    };

    return map[key] || {
      label: status || 'Tidak Diketahui',
      cls: 'status-pending',
      iconSvg:
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<circle cx="12" cy="12" r="9"></circle>' +
        '</svg>'
    };
  }

  function formatQty(val) {
    var num = Number(val);
    if (isNaN(num)) return '0';
    return Number.isInteger(num) ? String(num) : String(Math.round(num * 10) / 10);
  }

  /**
   * Susun ringkasan nama produk & jumlah item pada kartu pesanan
   */
  function buildProductSummary(order, items) {
    if (!items || items.length === 0) {
      return {
        title: 'Pesanan #' + order.id,
        itemCountText: 'Detail produk tersedia di halaman detail'
      };
    }

    var itemNames = [];
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      var prod = productMap[item.product_id];
      var name = prod && prod.name ? prod.name : ('Produk #' + item.product_id);
      var unit = (prod && prod.unit) ? prod.unit : 'kg';

      if (items.length === 1) {
        itemNames.push(name + ' (' + formatQty(item.quantity) + ' ' + unit + ')');
      } else {
        itemNames.push(name);
      }
    }

    var titleText = '';
    if (itemNames.length === 1) {
      titleText = itemNames[0];
    } else if (itemNames.length === 2) {
      titleText = itemNames[0] + ' + ' + itemNames[1];
    } else {
      titleText = itemNames[0] + ' + ' + itemNames[1] + ' (+' + (itemNames.length - 2) + ' produk lainnya)';
    }

    return {
      title: titleText,
      itemCountText: items.length + ' item beras'
    };
  }

  // 4. Muat Pesanan Pelanggan dari Backend
  function loadMyOrders() {
    if (!container) return;
    showLoading(container);

    Promise.all([
      API.getMyOrders(),
      API.getProducts({ limit: 100 }).catch(function() { return []; })
    ])
      .then(function(results) {
        var orders = results[0] || [];
        var products = results[1] || [];

        productMap = {};
        for (var i = 0; i < products.length; i++) {
          productMap[products[i].id] = {
            name: products[i].name,
            unit: products[i].unit || 'kg'
          };
        }

        ordersState = orders;

        if (orders.length === 0) {
          itemsByOrderId = {};
          renderOrdersList();
          return;
        }

        // Ambil item detail setiap pesanan agar nama produk dan jumlah item tampil
        var itemPromises = orders.map(function(order) {
          return API.getOrderItems(order.id)
            .then(function(items) {
              return { orderId: order.id, items: items || [] };
            })
            .catch(function() {
              return { orderId: order.id, items: [] };
            });
        });

        return Promise.all(itemPromises).then(function(itemResults) {
          itemsByOrderId = {};
          for (var j = 0; j < itemResults.length; j++) {
            itemsByOrderId[itemResults[j].orderId] = itemResults[j].items;
          }
          renderOrdersList();
        });
      })
      .catch(function(err) {
        if (err && (err.status === 401 || err.status === 403)) {
          try {
            sessionStorage.setItem('post_login_redirect', 'pesanan-saya.html');
          } catch (e) {}
          window.location.replace('login-pelanggan.html');
          return;
        }

        if (countBadge) {
          countBadge.textContent = '0 Pesanan';
        }

        var msg = (err && (err.message || (err.body && (err.body.message || err.body.error)))) ||
                  'Gagal memuat daftar pesanan Anda. Silakan coba lagi.';

        container.innerHTML =
          '<div class="pesanan-state-card">' +
            '<div class="empty-state-icon">⚠️</div>' +
            '<h2 class="empty-state-title">Gagal Memuat Pesanan</h2>' +
            '<p class="empty-state-desc">' + escapeHtml(msg) + '</p>' +
            '<button type="button" class="btn btn-primary" id="btn-retry-orders">Coba Lagi</button>' +
          '</div>';

        var retryBtn = document.getElementById('btn-retry-orders');
        if (retryBtn) {
          retryBtn.addEventListener('click', loadMyOrders);
        }
      });
  }

  // 5. Render Daftar Kartu Pesanan
  function renderOrdersList() {
    var totalOrders = ordersState.length;

    if (countBadge) {
      countBadge.textContent = totalOrders + ' Pesanan';
    }

    if (totalOrders === 0) {
      container.innerHTML =
        '<div class="pesanan-state-card">' +
          '<div class="empty-state-icon">📦</div>' +
          '<h2 class="empty-state-title">Belum Ada Pesanan</h2>' +
          '<p class="empty-state-desc">Anda belum memiliki riwayat transaksi belanja di Toko Beras UMMI.</p>' +
          '<a href="index.html" class="btn btn-primary">Mulai Belanja Beras</a>' +
        '</div>';
      return;
    }

    var html = '<div class="my-orders-list">';

    for (var i = 0; i < ordersState.length; i++) {
      var order = ordersState[i];
      var items = itemsByOrderId[order.id] || [];
      var summary = buildProductSummary(order, items);
      var statusKey = String(order.status || '').toLowerCase();
      var statusMeta = getStatusMeta(statusKey);
      var isBusy = !!inFlightOrderIds[order.id];

      html +=
        '<article class="my-order-card" data-order-id="' + escapeHtml(String(order.id)) + '">' +
          '<div class="my-order-card-main">' +
            '<div class="my-order-card-left">' +
              '<div class="order-status-icon-box ' + statusMeta.cls + '" title="' + escapeHtml(statusMeta.label) + '">' +
                statusMeta.iconSvg +
              '</div>' +

              '<div class="my-order-info">' +
                '<div class="my-order-products">' + escapeHtml(summary.title) + '</div>' +
                '<div class="my-order-meta">' +
                  '<span class="my-order-id">Pesanan #' + escapeHtml(String(order.id)) + '</span>' +
                  '<span class="my-order-dot">&bull;</span>' +
                  '<span>' + escapeHtml(summary.itemCountText) + '</span>' +
                '</div>' +
                '<span class="my-order-status-pill ' + statusMeta.cls + '">' +
                  statusMeta.iconSvg +
                  '<span>' + escapeHtml(statusMeta.label) + '</span>' +
                '</span>' +
              '</div>' +
            '</div>' +

            '<div class="my-order-card-right">' +
              '<div class="my-order-total-label">Total Pesanan</div>' +
              '<div class="my-order-total-value">' + formatRupiah(order.total_price) + '</div>' +
            '</div>' +
          '</div>' +

          '<div class="my-order-card-footer">' +
            '<span class="my-order-date-hint">Dipesan pada ' + escapeHtml(formatDate(order.created_at)) + '</span>' +
            '<div class="my-order-actions">' +
              '<a href="order.html?id=' + encodeURIComponent(order.id) + '" class="btn btn-outline btn-order-detail-link">Lihat Detail</a>';

      if (statusKey === 'pending' && order.payment_url) {
        html +=
          '<a href="' + escapeHtml(order.payment_url) + '" class="btn btn-gold btn-order-detail-link">Bayar Sekarang</a>';
      }

      if (statusKey === 'shipped') {
        html +=
          '<button type="button" class="btn btn-primary btn-confirm-received" data-order-id="' + escapeHtml(String(order.id)) + '"' + (isBusy ? ' disabled' : '') + '>' +
            (isBusy ? 'Mengirim...' : 'Pesanan Selesai') +
          '</button>';
      }

      html +=
            '</div>' +
          '</div>' +
        '</article>';
    }

    html += '</div>';
    container.innerHTML = html;

    bindConfirmButtons();
  }

  // 6. Handler Tombol "Pesanan Selesai" & Modal Konfirmasi
  function bindConfirmButtons() {
    var btns = container.querySelectorAll('.btn-confirm-received');
    btns.forEach(function(btn) {
      btn.addEventListener('click', function() {
        var orderId = this.getAttribute('data-order-id');
        if (!orderId || inFlightOrderIds[orderId] || isConfirmSubmitting) {
          return;
        }
        openConfirmModal(orderId);
      });
    });
  }

  function findOrderById(orderId) {
    var strId = String(orderId);
    for (var i = 0; i < ordersState.length; i++) {
      if (String(ordersState[i].id) === strId) {
        return ordersState[i];
      }
    }
    return null;
  }

  function openConfirmModal(orderId) {
    pendingConfirmOrderId = orderId;
    var order = findOrderById(orderId);
    var items = order ? (itemsByOrderId[order.id] || []) : [];
    var summary = order ? buildProductSummary(order, items) : { title: '' };

    if (modalOrderInfoEl) {
      modalOrderInfoEl.textContent = 'Pesanan #' + orderId + (summary.title ? ' — ' + summary.title : '');
    }

    setModalSubmittingState(false);
    if (modalOverlay) {
      modalOverlay.classList.add('show');
    }
  }

  function closeConfirmModal() {
    if (isConfirmSubmitting) return;
    pendingConfirmOrderId = null;
    if (modalOverlay) {
      modalOverlay.classList.remove('show');
    }
  }

  function setModalSubmittingState(submitting) {
    isConfirmSubmitting = submitting;
    if (modalOkBtn) {
      modalOkBtn.disabled = submitting;
      modalOkBtn.textContent = submitting ? 'Mengirim...' : 'Ya, Sudah Diterima';
    }
    if (modalCancelBtn) {
      modalCancelBtn.disabled = submitting;
    }
    if (modalCloseBtn) {
      modalCloseBtn.disabled = submitting;
    }
  }

  function submitConfirmReceived() {
    if (!pendingConfirmOrderId || isConfirmSubmitting) {
      return;
    }

    var targetOrderId = pendingConfirmOrderId;
    if (inFlightOrderIds[targetOrderId]) {
      return;
    }

    inFlightOrderIds[targetOrderId] = true;
    setModalSubmittingState(true);

    // Nonaktifkan juga tombol pada kartu pesanan agar tidak bisa diklik ulang
    var cardBtn = container.querySelector('.btn-confirm-received[data-order-id="' + targetOrderId + '"]');
    if (cardBtn) {
      cardBtn.disabled = true;
      cardBtn.textContent = 'Mengirim...';
    }

    API.confirmOrderReceived(targetOrderId)
      .then(function() {
        delete inFlightOrderIds[targetOrderId];
        setModalSubmittingState(false);
        pendingConfirmOrderId = null;
        if (modalOverlay) {
          modalOverlay.classList.remove('show');
        }

        if (typeof showToast === 'function') {
          showToast('Konfirmasi penerimaan pesanan telah dikirim kepada admin.', 'success');
        }

        // Muat ulang daftar pesanan dari backend (status tetap shipped sampai admin menyelesaikan)
        loadMyOrders();
      })
      .catch(function(err) {
        delete inFlightOrderIds[targetOrderId];
        setModalSubmittingState(false);
        pendingConfirmOrderId = null;
        if (modalOverlay) {
          modalOverlay.classList.remove('show');
        }

        if (cardBtn) {
          cardBtn.disabled = false;
          cardBtn.textContent = 'Pesanan Selesai';
        }

        if (err && (err.status === 401 || err.status === 403)) {
          try {
            sessionStorage.setItem('post_login_redirect', 'pesanan-saya.html');
          } catch (e) {}
          window.location.replace('login-pelanggan.html');
          return;
        }

        if (err && err.status === 409) {
          if (typeof showToast === 'function') {
            showToast('Pesanan sudah pernah dikonfirmasi.', 'warning');
          }
          return;
        }

        var errMsg = (err && (err.message || (err.body && (err.body.message || err.body.error)))) ||
                     'Gagal mengirim konfirmasi penerimaan pesanan.';
        if (typeof showToast === 'function') {
          showToast(errMsg, 'error');
        }
      });
  }

  if (modalCancelBtn) {
    modalCancelBtn.addEventListener('click', closeConfirmModal);
  }
  if (modalCloseBtn) {
    modalCloseBtn.addEventListener('click', closeConfirmModal);
  }
  if (modalOverlay) {
    modalOverlay.addEventListener('click', function(e) {
      if (e.target === modalOverlay) {
        closeConfirmModal();
      }
    });
  }
  if (modalOkBtn) {
    modalOkBtn.addEventListener('click', submitConfirmReceived);
  }

  // Mulai inisialisasi halaman
  initHeaderInfo();
  loadMyOrders();
});
