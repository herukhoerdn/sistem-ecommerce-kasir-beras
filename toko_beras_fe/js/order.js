// Halaman Status Pesanan (order.html)
document.addEventListener('DOMContentLoaded', function() {
  // Sisipkan header standar
  document.body.insertBefore(createHeader(), document.getElementById('app'));

  var app = document.getElementById('app');
  var orderId = getQueryParam('id');

  if (orderId) {
    // Mode detail pesanan
    loadOrderDetail(orderId);
  } else {
    // Mode pencarian & riwayat pesanan
    renderOrderLookup();
  }

  var pollingTimer = null;

  function stopPolling() {
    if (pollingTimer) {
      clearInterval(pollingTimer);
      pollingTimer = null;
    }
  }

  window.addEventListener('beforeunload', stopPolling);

  /**
   * Sensor sebagian nomor HP pelanggan untuk privasi (contoh: 0812****7890)
   */
  function maskPhone(phone) {
    if (!phone || phone === '-') return '-';
    var str = String(phone).trim();
    if (str.length <= 6) return str;
    return str.slice(0, 4) + '****' + str.slice(-3);
  }

  /**
   * Tampilkan form Cek Pesanan dan daftar Pesanan Saya
   */
  function renderOrderLookup() {
    stopPolling();

    var savedIds = Cart.getOrderIds();

    var html =
      '<nav class="breadcrumb">' +
        '<a href="index.html">Beranda</a>' +
        '<span class="breadcrumb-sep"></span>' +
        '<span>Status Pesanan</span>' +
      '</nav>' +

      '<h1 class="page-title">Status Pesanan</h1>' +

      // Seksi 1: Cek Pesanan
      '<div class="order-lookup">' +
        '<h2 class="order-lookup-title">Cek Status Pesanan</h2>' +
        '<p style="font-size: 0.88rem; color: var(--color-text-light); text-align: center; margin-bottom: 16px;">' +
          'Masukkan nomor pesanan yang Anda terima saat checkout untuk memantau status terkini.' +
        '</p>' +
        '<form id="lookup-form" class="order-lookup-form">' +
          '<input type="text" id="lookup-id-input" class="form-input" placeholder="Contoh: 1001" required>' +
          '<button type="submit" class="btn btn-primary">Cek</button>' +
        '</form>' +
      '</div>' +

      // Seksi 2: Pesanan Saya
      '<div class="order-list">' +
        '<h2 class="order-list-title">Pesanan Saya di Perangkat Ini</h2>';

    if (!savedIds || savedIds.length === 0) {
      html +=
        '<div class="empty-state" style="padding: 30px 16px; background: var(--color-white); border-radius: var(--radius-md);">' +
          '<div class="empty-state-icon">📦</div>' +
          '<p class="empty-state-text">Belum ada riwayat pesanan di perangkat ini.</p>' +
          '<a href="index.html" class="btn btn-primary btn-sm">Mulai Belanja</a>' +
        '</div>';
    } else {
      html += '<div class="saved-orders-container">';
      for (var i = 0; i < savedIds.length; i++) {
        var id = savedIds[i];
        html +=
          '<a href="order.html?id=' + encodeURIComponent(id) + '" class="order-list-item">' +
            '<div>' +
              '<strong>Pesanan #' + escapeHtml(String(id)) + '</strong>' +
              '<div style="font-size: 0.8rem; color: var(--color-text-light);">Klik untuk melihat status</div>' +
            '</div>' +
            '<span class="btn btn-sm btn-outline">Lihat Status &rsaquo;</span>' +
          '</a>';
      }
      html += '</div>';
    }

    html += '</div>';

    app.innerHTML = html;

    // Handle submit form pencarian
    var form = document.getElementById('lookup-form');
    if (form) {
      form.addEventListener('submit', function(e) {
        e.preventDefault();
        var input = document.getElementById('lookup-id-input');
        var val = input ? input.value.trim() : '';
        if (val) {
          window.location.href = 'order.html?id=' + encodeURIComponent(val);
        }
      });
    }
  }

  /**
   * Muat data pesanan dari API
   */
  function loadOrderDetail(id) {
    showLoading(app);

    var parsedId = isNaN(id) ? id : parseInt(id, 10);

    // Ambil order, order items, dan produk map
    Promise.all([
      API.getOrder(parsedId),
      API.getOrderItems(parsedId).catch(function() { return []; }),
      API.getProducts({ limit: 100 }).catch(function() { return []; })
    ]).then(function(results) {
      var order = results[0];
      var items = results[1] || [];
      var products = results[2] || [];

      // Simpan ke riwayat lokal agar dapat diakses di Pesanan Saya
      Cart.saveOrderId(parsedId);

      // Buat map id-to-name
      var productMap = {};
      for (var i = 0; i < products.length; i++) {
        productMap[products[i].id] = products[i].name;
      }

      renderOrderView(order, items, productMap);

      // Mulai polling jika status belum final
      if (order.status !== 'selesai' && order.status !== 'dibatalkan') {
        startOrderPolling(parsedId, order.status, items, productMap);
      }
    }).catch(function(err) {
      var msg = 'Gagal memuat informasi pesanan.';
      if (err.status === 404) {
        msg = 'Pesanan #' + escapeHtml(String(id)) + ' tidak ditemukan. Pastikan nomor pesanan sudah benar.';
      } else if (err.body && err.body.error) {
        msg = err.body.error;
      }
      showError(app, msg, function() {
        loadOrderDetail(id);
      });

      // Tambahkan tombol navigasi kembali ke halaman lookup
      var errDiv = app.querySelector('.error-state');
      if (errDiv) {
        var backBtn = document.createElement('a');
        backBtn.href = 'order.html';
        backBtn.className = 'btn btn-secondary';
        backBtn.style.marginLeft = '8px';
        backBtn.textContent = 'Kembali ke Cek Pesanan';
        errDiv.appendChild(backBtn);
      }
    });
  }

  /**
   * Mulai auto-refresh polling setiap 5 detik
   */
  function startOrderPolling(id, initialStatus, items, productMap) {
    stopPolling();
    var currentStatus = initialStatus;
    var interval = (typeof CONFIG !== 'undefined' && CONFIG.POLLING_INTERVAL) ? CONFIG.POLLING_INTERVAL : 5000;

    pollingTimer = setInterval(function() {
      API.getOrder(id).then(function(latestOrder) {
        if (latestOrder.status !== currentStatus) {
          currentStatus = latestOrder.status;
          showToast('Status pesanan diperbarui: ' + getStatusText(currentStatus), 'info');
          renderOrderView(latestOrder, items, productMap);

          if (currentStatus === 'selesai' || currentStatus === 'dibatalkan') {
            stopPolling();
          }
        }
      }).catch(function(e) {
        console.warn('Gagal memperbarui status pesanan secara otomatis:', e);
      });
    }, interval);
  }

  /**
   * Render seluruh tampilan detail pesanan
   */
  function renderOrderView(order, items, productMap) {
    var status = order.status;

    var html =
      '<nav class="breadcrumb">' +
        '<a href="index.html">Beranda</a>' +
        '<span class="breadcrumb-sep"></span>' +
        '<a href="order.html">Status Pesanan</a>' +
        '<span class="breadcrumb-sep"></span>' +
        '<span>Pesanan #' + escapeHtml(String(order.id)) + '</span>' +
      '</nav>' +

      '<div class="order-detail">' +
        // Header pesanan
        '<div class="order-header">' +
          '<div>' +
            '<h1 class="order-number">Pesanan #' + escapeHtml(String(order.id)) + '</h1>' +
            '<div class="order-date">Tanggal: ' + formatDate(order.created_at) + '</div>' +
          '</div>' +
          '<div>' +
            '<span class="' + getStatusBadgeClass(status) + '">' + getStatusText(status) + '</span>' +
          '</div>' +
        '</div>' +

        // Tracker status
        renderStatusTracker(status) +

        // Info box status terkini
        renderStatusBanner(order) +

        // Tombol Bayar Sekarang (jika pending dan ada payment_url)
        renderPaymentAction(order) +

        // Daftar Produk yang dipesan
        '<div style="margin-top: 24px;">' +
          '<h3 style="font-size: 1.05rem; font-weight: 700; margin-bottom: 12px; padding-bottom: 8px; border-bottom: 2px solid var(--color-cream-dark);">' +
            'Rincian Produk' +
          '</h3>' +
          '<div class="order-items-list">';

    if (!items || items.length === 0) {
      html += '<p style="color: var(--color-text-light); font-size: 0.9rem;">Tidak ada rincian produk.</p>';
    } else {
      for (var i = 0; i < items.length; i++) {
        var item = items[i];
        var name = productMap[item.product_id] || ('Produk #' + item.product_id);
        var subtotal = item.price_at_order * item.quantity;
        html +=
          '<div class="checkout-item">' +
            '<div class="checkout-item-name">' +
              '<strong>' + escapeHtml(name) + '</strong>' +
              '<div style="font-size: 0.82rem; color: var(--color-text-light);">' +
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
          // Total pembayaran
          '<div class="info-row" style="font-size: 1.1rem; font-weight: 700; margin-top: 14px; padding-top: 12px; border-top: 2px solid var(--color-cream-dark);">' +
            '<span>Total Pembayaran</span>' +
            '<span style="color: var(--color-primary);">' + formatRupiah(order.total_price) + '</span>' +
          '</div>' +
        '</div>' +

        // Informasi Pengiriman & Pelanggan
        '<div style="margin-top: 24px;">' +
          '<h3 style="font-size: 1.05rem; font-weight: 700; margin-bottom: 12px; padding-bottom: 8px; border-bottom: 2px solid var(--color-cream-dark);">' +
            'Informasi Pengiriman' +
          '</h3>' +
          '<div class="info-row">' +
            '<span class="info-label">Nama Pelanggan</span>' +
            '<span class="info-value">' + escapeHtml(order.customer_name || '-') + '</span>' +
          '</div>' +
          '<div class="info-row">' +
            '<span class="info-label">Nomor WhatsApp / HP</span>' +
            '<span class="info-value">' + escapeHtml(maskPhone(order.customer_phone)) + '</span>' +
          '</div>' +
          '<div class="info-row">' +
            '<span class="info-label">Alamat Pengiriman</span>' +
            '<span class="info-value" style="max-width: 65%; word-break: break-word;">' + escapeHtml(order.shipping_address || '-') + '</span>' +
          '</div>' +
          '<div class="info-row">' +
            '<span class="info-label">Metode Pembayaran</span>' +
            '<span class="info-value">' + escapeHtml(order.payment_method ? (order.payment_method.toUpperCase()) : 'Midtrans') + '</span>' +
          '</div>' +
          (order.paid_at ? (
            '<div class="info-row">' +
              '<span class="info-label">Waktu Pembayaran</span>' +
              '<span class="info-value">' + formatDate(order.paid_at) + '</span>' +
            '</div>'
          ) : '') +
        '</div>' +

        // Tombol Aksi Bawah
        '<div style="display: flex; gap: 12px; margin-top: 28px; flex-wrap: wrap;">' +
          '<a href="order.html" class="btn btn-secondary" style="flex: 1; text-align: center;">Cek Pesanan Lain</a>' +
          '<a href="index.html" class="btn btn-outline" style="flex: 1; text-align: center;">Kembali ke Toko</a>' +
        '</div>' +
      '</div>';

    app.innerHTML = html;
  }

  /**
   * Render status step tracker
   */
  function renderStatusTracker(status) {
    if (status === 'dibatalkan') {
      return (
        '<div class="status-tracker">' +
          '<div class="status-step active">' +
            '<div class="status-step-dot">✓</div>' +
            '<div class="status-step-label">Dipesan</div>' +
          '</div>' +
          '<div class="status-step cancelled">' +
            '<div class="status-step-dot">✕</div>' +
            '<div class="status-step-label">Dibatalkan</div>' +
          '</div>' +
        '</div>'
      );
    }

    var steps = [
      { key: 'pending', label: 'Menunggu Bayar' },
      { key: 'paid', label: 'Dibayar' },
      { key: 'shipped', label: 'Dikirim' },
      { key: 'selesai', label: 'Selesai' }
    ];

    var stepOrder = { 'pending': 0, 'paid': 1, 'shipped': 2, 'selesai': 3 };
    var currentIdx = stepOrder[status] !== undefined ? stepOrder[status] : 0;

    var trackerHtml = '<div class="status-tracker">';
    for (var i = 0; i < steps.length; i++) {
      var isActive = i <= currentIdx;
      var isCompleted = i < currentIdx;
      var dotContent = isCompleted ? '✓' : (i + 1);

      trackerHtml +=
        '<div class="status-step ' + (isActive ? 'active' : '') + '">' +
          '<div class="status-step-dot">' + dotContent + '</div>' +
          '<div class="status-step-label">' + steps[i].label + '</div>' +
        '</div>';
    }
    trackerHtml += '</div>';

    return trackerHtml;
  }

  /**
   * Banner status informasi
   */
  function renderStatusBanner(order) {
    var status = order.status;

    if (status === 'pending') {
      return (
        '<div style="background: var(--color-warning-bg); border-left: 4px solid var(--color-warning); padding: 14px 16px; border-radius: var(--radius-sm); margin: 16px 0;">' +
          '<strong style="color: #e65100; display: block; font-size: 0.95rem;">Menunggu Pembayaran</strong>' +
          '<p style="font-size: 0.88rem; margin-top: 4px; color: var(--color-text);">' +
            'Silakan lakukan pembayaran agar pesanan Anda dapat segera diproses.' +
          '</p>' +
        '</div>'
      );
    }

    if (status === 'paid') {
      return (
        '<div style="background: var(--color-info-bg); border-left: 4px solid var(--color-info); padding: 14px 16px; border-radius: var(--radius-sm); margin: 16px 0;">' +
          '<strong style="color: var(--color-info); display: block; font-size: 0.95rem;">Pembayaran Diterima</strong>' +
          '<p style="font-size: 0.88rem; margin-top: 4px; color: var(--color-text);">' +
            'Pesanan menunggu diproses admin.' +
          '</p>' +
        '</div>'
      );
    }

    if (status === 'shipped') {
      return (
        '<div style="background: #e8eaf6; border-left: 4px solid #3f51b5; padding: 14px 16px; border-radius: var(--radius-sm); margin: 16px 0;">' +
          '<strong style="color: #3f51b5; display: block; font-size: 0.95rem;">Dikirim</strong>' +
          '<p style="font-size: 0.88rem; margin-top: 4px; color: var(--color-text);">' +
            'Pesanan sedang dikirim ke alamat tujuan Anda.' +
          '</p>' +
        '</div>'
      );
    }

    if (status === 'selesai') {
      return (
        '<div style="background: var(--color-success-bg); border-left: 4px solid var(--color-success); padding: 14px 16px; border-radius: var(--radius-sm); margin: 16px 0;">' +
          '<strong style="color: var(--color-success); display: block; font-size: 0.95rem;">Selesai</strong>' +
          '<p style="font-size: 0.88rem; margin-top: 4px; color: var(--color-text);">' +
            'Pesanan telah selesai. Terima kasih telah berbelanja di ' + escapeHtml(CONFIG.STORE_NAME) + '!' +
          '</p>' +
        '</div>'
      );
    }

    if (status === 'dibatalkan') {
      return (
        '<div style="background: var(--color-error-bg); border-left: 4px solid var(--color-error); padding: 14px 16px; border-radius: var(--radius-sm); margin: 16px 0;">' +
          '<strong style="color: var(--color-error); display: block; font-size: 0.95rem;">Dibatalkan</strong>' +
          '<p style="font-size: 0.88rem; margin-top: 4px; color: var(--color-text);">' +
            'Pembayaran gagal atau kedaluwarsa, atau pesanan tidak dapat dipenuhi.' +
          '</p>' +
        '</div>'
      );
    }

    return '';
  }

  /**
   * Tombol pembayaran untuk status pending
   */
  function renderPaymentAction(order) {
    if (order.status === 'pending' && order.payment_url) {
      return (
        '<div style="margin: 16px 0;">' +
          '<a href="' + escapeHtml(order.payment_url) + '" class="btn btn-primary btn-block btn-lg" style="font-weight: 700;">' +
            'Bayar Sekarang' +
          '</a>' +
        '</div>'
      );
    }
    return '';
  }
});
