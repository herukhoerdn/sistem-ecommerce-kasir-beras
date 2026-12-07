// Logika Halaman Checkout Toko Beras
(function() {
  'use strict';

  // 1. Sisipkan header sebelum container utama #app
  var appEl = document.getElementById('app');
  if (appEl) {
    document.body.insertBefore(createHeader(), appEl);
  }

  // 2. Periksa keranjang: Jika kosong, langsung redirect ke index.html
  var cartItems = Cart.getItems();
  if (!cartItems || cartItems.length === 0) {
    window.location.replace('index.html');
    return;
  }

  // 3. Wajib login pelanggan untuk melanjutkan checkout
  var customerToken;
  try { customerToken = sessionStorage.getItem('customer_token'); } catch(e) {}
  if (!customerToken) {
    try { sessionStorage.setItem('post_login_redirect', 'checkout.html'); } catch(e) {}
    window.location.replace('login-pelanggan.html');
    return;
  }

  var checkoutContentEl = document.getElementById('checkout-content');
  var isSubmitting = false;

  /**
   * Format pembulatan kelipatan 0.5
   */
  function normalizeQty(val) {
    return Math.round(val * 2) / 2;
  }

  /**
   * Render seluruh tampilan Checkout (Step 1 dan Step 2)
   */
  function renderCheckout() {
    var estimatedTotal = Cart.getEstimatedTotal();
    var html = '';

    // Step 1: Konfirmasi Pesanan
    html += '<div class="checkout-section" id="step-confirmation">';
    html += '  <h2 class="checkout-section-title">Konfirmasi Rincian Pesanan</h2>';
    html += '  <p style="margin-bottom: 14px; font-size: 0.95rem; color: var(--color-text);">Apakah Anda yakin dengan pesanan berikut?</p>';
    html += '  <div class="checkout-items-list" id="checkout-items">';

    cartItems.forEach(function(item) {
      var itemSubtotal = item.price * item.quantity;
      var unit = item.unit || 'kg';
      html += '<div class="checkout-item">';
      html += '  <span class="checkout-item-name">' + escapeHtml(item.name) + ' (' + normalizeQty(item.quantity) + ' ' + escapeHtml(unit) + ')</span>';
      html += '  <span class="checkout-item-detail">' + formatRupiah(itemSubtotal) + '</span>';
      html += '</div>';
    });

    html += '  </div>'; // .checkout-items-list

    html += '  <div class="cart-summary-row cart-summary-total" style="margin-top: 16px;">';
    html += '    <span>Estimasi Total</span>';
    html += '    <span>' + formatRupiah(estimatedTotal) + '</span>';
    html += '  </div>';
    html += '  <p class="cart-summary-note">* Total akhir dihitung saat pesanan dibuat.</p>';

    // Tombol Konfirmasi Step 1
    html += '  <div class="checkout-actions" id="step-1-actions" style="margin-top: 24px;">';
    html += '    <button type="button" class="btn btn-primary btn-lg" id="btn-confirm-yes">Ya, lanjutkan</button>';
    html += '    <a href="cart.html" class="btn btn-secondary btn-lg" id="btn-confirm-no">Tidak, kembali ke keranjang</a>';
    html += '  </div>';
    html += '</div>'; // #step-confirmation

    // Step 2: Formulir Pengiriman & Pembayaran (Awalnya tersembunyi)
    html += '<div class="checkout-section" id="step-form" style="display: none;">';
    html += '  <h2 class="checkout-section-title">Informasi Pengiriman & Pembayaran</h2>';

    // Banner error umum (misal 400, 409, 500)
    html += '  <div id="form-general-error" class="stock-warning" style="display: none; margin-bottom: 16px;"></div>';

    html += '  <form id="checkout-form" novalidate>';

    // Input Nama
    html += '    <div class="form-group">';
    html += '      <label for="customer_name" class="form-label">Nama Lengkap <span style="color: var(--color-error)">*</span></label>';
    html += '      <input type="text" id="customer_name" name="customer_name" class="form-input" placeholder="Masukkan nama lengkap Anda" autocomplete="name" required>';
    html += '      <div class="form-error" id="error-customer_name">Nama wajib diisi.</div>';
    html += '    </div>';

    // Input No HP
    html += '    <div class="form-group">';
    html += '      <label for="customer_phone" class="form-label">Nomor WhatsApp / HP <span style="color: var(--color-error)">*</span></label>';
    html += '      <input type="tel" id="customer_phone" name="customer_phone" class="form-input" placeholder="Masukan nomor Whatsapp/HP" autocomplete="tel" required>';
    html += '      <div class="form-error" id="error-customer_phone">Nomor HP wajib diisi (9-15 digit angka).</div>';
    html += '    </div>';

    // Input Alamat Pengiriman
    html += '    <div class="form-group">';
    html += '      <label for="shipping_address" class="form-label">Alamat Pengiriman <span style="color: var(--color-error)">*</span></label>';
    html += '      <textarea id="shipping_address" name="shipping_address" class="form-textarea" rows="3" placeholder="Masukkan nama jalan, nomor rumah, RT/RW, kecamatan, kota/kabupaten" required></textarea>';
    html += '      <div class="form-error" id="error-shipping_address">Alamat pengiriman wajib diisi.</div>';
    html += '    </div>';

    // Pilihan Metode Pembayaran
    html += '    <div class="form-group">';
    html += '      <label class="form-label">Metode Pembayaran <span style="color: var(--color-error)">*</span></label>';
    html += '      <div class="payment-options">';

    html += '        <label class="payment-option selected" id="opt-bank_transfer">';
    html += '          <input type="radio" name="payment_method" value="bank_transfer" checked>';
    html += '          <span class="payment-option-label">Transfer Bank</span>';
    html += '        </label>';

    html += '        <label class="payment-option" id="opt-qris">';
    html += '          <input type="radio" name="payment_method" value="qris">';
    html += '          <span class="payment-option-label">QRIS</span>';
    html += '        </label>';

    html += '    <div class="form-group">';
    html += '      <small><em>Pilih kategori pembayaran. Detail metode pembayaran akan dipilih pada halaman pembayaran.</em></small>';
    html += '      <div class="payment-options">';

    html += '      </div>'; // .payment-options
    html += '      <div class="form-error" id="error-payment_method">Silakan pilih salah satu metode pembayaran.</div>';
    html += '    </div>'; // .form-group

    // Tombol Aksi Submit Form
    html += '    <div class="checkout-actions" style="margin-top: 24px;">';
    html += '      <button type="button" id="btn-konfirmasi-pengiriman" class="btn btn-outline btn-block btn-lg" style="margin-bottom: 12px; border: 2px solid var(--color-primary); color: var(--color-primary); background: transparent; font-weight: 700;">';
    html += '        ✓ Konfirmasi Informasi Pengiriman';
    html += '      </button>';
    html += '      <button type="submit" id="btn-submit-order" class="btn btn-primary btn-block btn-lg">';
    html += '        <span class="btn-text">Bayar Sekarang</span>';
    html += '      </button>';
    html += '    </div>';

    html += '  </form>'; // #checkout-form
    html += '</div>'; // #step-form

    checkoutContentEl.innerHTML = html;

    // Pasang handler tombol konfirmasi dan interaksi form
    initStepConfirmation();
    initPaymentOptions();
    initFormValidation();
    initKonfirmasiPengiriman();
  }

  /**
   * Handler tombol Konfirmasi Informasi Pengiriman (hanya UI, tidak ke backend)
   */
  function initKonfirmasiPengiriman() {
    var btn = document.getElementById('btn-konfirmasi-pengiriman');
    if (!btn) return;

    btn.addEventListener('click', function() {
      // Ambil nilai field
      var nama = (document.getElementById('customer_name') || {}).value || '';
      var hp   = (document.getElementById('customer_phone') || {}).value || '';
      var alamat = (document.getElementById('shipping_address') || {}).value || '';

      // Validasi ringan: semua field wajib terisi sebelum konfirmasi
      if (!nama.trim() || !hp.trim() || !alamat.trim()) {
        if (typeof showToast === 'function') {
          showToast('Harap isi semua data pengiriman terlebih dahulu.', 'error', 3000);
        }
        return;
      }

      // Tandai tombol sudah dikonfirmasi (bisa diklik lagi untuk ubah)
      btn.textContent = '✓ Informasi Pengiriman Telah Dikonfirmasi';
      btn.style.background = '#e8f5e9';
      btn.style.borderColor = '#2e7d32';
      btn.style.color = '#2e7d32';

      // Tampilkan toast kecil
      if (typeof showToast === 'function') {
        showToast('Informasi pengiriman telah dikonfirmasi ✓', 'success', 3000);
      }
    });
  }

  /**
   * Step 1: Handler tombol 'Ya, lanjutkan' dan 'Tidak, kembali ke keranjang'
   */
  function initStepConfirmation() {
    var btnYes = document.getElementById('btn-confirm-yes');
    var step1Actions = document.getElementById('step-1-actions');
    var stepForm = document.getElementById('step-form');

    if (btnYes) {
      btnYes.addEventListener('click', function() {
        // Sembunyikan tombol konfirmasi Step 1 agar fokus ke formulir
        if (step1Actions) {
          step1Actions.style.display = 'none';
        }
        // Tampilkan Step 2
        if (stepForm) {
          stepForm.style.display = 'block';
          stepForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
          var nameInput = document.getElementById('customer_name');
          if (nameInput) {
            nameInput.focus();
          }
        }
      });
    }
  }

  /**
   * Handler pilihan radio metode pembayaran agar tampilan terpilih update
   */
  function initPaymentOptions() {
    var radioButtons = document.querySelectorAll('input[name="payment_method"]');
    var paymentOptionLabels = document.querySelectorAll('.payment-option');

    radioButtons.forEach(function(radio) {
      radio.addEventListener('change', function() {
        paymentOptionLabels.forEach(function(label) {
          label.classList.remove('selected');
        });
        var parentLabel = radio.closest('.payment-option');
        if (parentLabel) {
          parentLabel.classList.add('selected');
        }
      });
    });
  }

  /**
   * Helper untuk membersihkan format nomor HP (hapus spasi, tanda minus, konversi +62)
   */
  function sanitizePhone(rawPhone) {
    if (!rawPhone) return '';
    var cleaned = rawPhone.trim().replace(/[\s\-\(\)\.]/g, '');
    if (cleaned.indexOf('+62') === 0) {
      cleaned = '0' + cleaned.slice(3);
    } else if (cleaned.indexOf('62') === 0 && cleaned.length >= 11) {
      cleaned = '0' + cleaned.slice(2);
    }
    return cleaned;
  }

  /**
   * Tampilkan error field tertentu
   */
  function setFieldError(fieldId, errorMsg) {
    var inputEl = document.getElementById(fieldId);
    var errEl = document.getElementById('error-' + fieldId);

    if (inputEl) {
      inputEl.classList.add('error');
    }
    if (errEl) {
      if (errorMsg) errEl.textContent = errorMsg;
      errEl.classList.add('show');
    }
  }

  /**
   * Bersihkan error field tertentu
   */
  function clearFieldError(fieldId) {
    var inputEl = document.getElementById(fieldId);
    var errEl = document.getElementById('error-' + fieldId);

    if (inputEl) {
      inputEl.classList.remove('error');
    }
    if (errEl) {
      errEl.classList.remove('show');
    }
  }

  /**
   * Tampilkan pesan error umum pada form
   */
  function showFormGeneralError(message) {
    var banner = document.getElementById('form-general-error');
    if (banner) {
      banner.innerHTML = message;
      banner.style.display = 'block';
      banner.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  /**
   * Sembunyikan pesan error umum pada form
   */
  function hideFormGeneralError() {
    var banner = document.getElementById('form-general-error');
    if (banner) {
      banner.innerHTML = '';
      banner.style.display = 'none';
    }
  }

  /**
   * Reset tombol submit ke kondisi normal
   */
  function resetSubmitButton() {
    isSubmitting = false;
    var btn = document.getElementById('btn-submit-order');
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<span class="btn-text">Bayar Sekarang</span>';
    }
  }

  /**
   * Set tombol submit ke kondisi loading
   */
  function setSubmitButtonLoading() {
    isSubmitting = true;
    var btn = document.getElementById('btn-submit-order');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML =
        '<span class="spinner" style="width: 20px; height: 20px; border-width: 2px; margin: 0 8px 0 0; display: inline-block; vertical-align: middle;"></span>' +
        '<span class="btn-text">Memproses Pesanan...</span>';
    }
  }

  /**
   * Validasi client-side formulir
   */
  function validateForm() {
    var isValid = true;
    var firstInvalidField = null;

    hideFormGeneralError();

    var nameInput = document.getElementById('customer_name');
    var phoneInput = document.getElementById('customer_phone');
    var addressInput = document.getElementById('shipping_address');
    var paymentMethodRadios = document.querySelectorAll('input[name="payment_method"]');

    // 1. Validasi Nama
    var nameVal = nameInput ? nameInput.value.trim() : '';
    if (!nameVal) {
      setFieldError('customer_name', 'Nama lengkap wajib diisi.');
      isValid = false;
      if (!firstInvalidField) firstInvalidField = nameInput;
    } else {
      clearFieldError('customer_name');
    }

    // 2. Validasi No HP (9-15 digit)
    var rawPhone = phoneInput ? phoneInput.value : '';
    var cleanPhone = sanitizePhone(rawPhone);
    var phoneRegex = /^\d{9,15}$/;

    if (!cleanPhone) {
      setFieldError('customer_phone', 'Nomor HP wajib diisi.');
      isValid = false;
      if (!firstInvalidField) firstInvalidField = phoneInput;
    } else if (!phoneRegex.test(cleanPhone)) {
      setFieldError('customer_phone', 'Nomor HP tidak valid. Masukkan 9-15 digit angka (contoh: 081234567890).');
      isValid = false;
      if (!firstInvalidField) firstInvalidField = phoneInput;
    } else {
      clearFieldError('customer_phone');
    }

    // 3. Validasi Alamat Pengiriman
    var addressVal = addressInput ? addressInput.value.trim() : '';
    if (!addressVal) {
      setFieldError('shipping_address', 'Alamat pengiriman wajib diisi.');
      isValid = false;
      if (!firstInvalidField) firstInvalidField = addressInput;
    } else {
      clearFieldError('shipping_address');
    }

    // 4. Validasi Metode Pembayaran
    var paymentVal = '';
    paymentMethodRadios.forEach(function(radio) {
      if (radio.checked) paymentVal = radio.value;
    });

    if (!paymentVal) {
      setFieldError('payment_method', 'Silakan pilih salah satu metode pembayaran.');
      isValid = false;
    } else {
      clearFieldError('payment_method');
    }

    if (!isValid && firstInvalidField) {
      firstInvalidField.focus();
    }

    return {
      isValid: isValid,
      data: {
        customer_name: nameVal,
        customer_phone: cleanPhone,
        shipping_address: addressVal,
        payment_method: paymentVal
      }
    };
  }

  /**
   * Handler submit formulir dan panggilan API.createOrder
   */
  function initFormValidation() {
    var form = document.getElementById('checkout-form');
    var nameInput = document.getElementById('customer_name');
    var phoneInput = document.getElementById('customer_phone');
    var addressInput = document.getElementById('shipping_address');

    // Hapus pesan error saat pengguna mulai mengetik
    if (nameInput) {
      nameInput.addEventListener('input', function() { clearFieldError('customer_name'); });
    }
    if (phoneInput) {
      phoneInput.addEventListener('input', function() { clearFieldError('customer_phone'); });
    }
    if (addressInput) {
      addressInput.addEventListener('input', function() { clearFieldError('shipping_address'); });
    }

    if (!form) return;

    form.addEventListener('submit', function(e) {
      e.preventDefault();

      if (isSubmitting) return;

      var validation = validateForm();
      if (!validation.isValid) return;

      // Ambil data item keranjang untuk payload pesanan
      var currentItems = Cart.getItems();
      if (!currentItems || currentItems.length === 0) {
        showToast('Keranjang Anda kosong. Mengalihkan ke beranda...', 'warning');
        window.location.replace('index.html');
        return;
      }

      var orderPayload = {
        customer_name: validation.data.customer_name,
        customer_phone: validation.data.customer_phone,
        shipping_address: validation.data.shipping_address,
        payment_method: validation.data.payment_method,
        items: currentItems.map(function(it) {
          return {
            product_id: it.product_id,
            quantity: it.quantity
          };
        })
      };

      setSubmitButtonLoading();

      // Panggil API createOrder
      API.createOrder(orderPayload)
        .then(function(res) {
          // Sukses pembuatan pesanan (status 201)
          var orderId = res.order_id;
          Cart.saveOrderId(orderId);
          Cart.clear();
          updateCartBadge();

          showToast('Pesanan #' + orderId + ' berhasil dibuat!', 'success');

          // Alihkan ke URL pembayaran jika ada, atau ke order.html?id=ORDER_ID
          if (res.payment_url && typeof res.payment_url === 'string' && res.payment_url.trim() !== '') {
            window.location.href = res.payment_url;
          } else {
            window.location.href = 'order.html?id=' + encodeURIComponent(orderId);
          }
        })
        .catch(function(err) {
          handleOrderError(err, currentItems);
        });
    });
  }

  /**
   * Penanganan error API saat membuat pesanan
   */
  function handleOrderError(err, currentItems) {
    var status = err.status || 500;
    var errMsg = (err.body && err.body.error) ? err.body.error : err.message;

    // Kasus 1: Error 409 (Stok tidak mencukupi)
    // Tampilkan pesan error server (menyebutkan nama produk), alihkan ke cart.html tanpa mengosongkan keranjang.
    if (status === 409) {
      var serverNotice = errMsg || 'Stok produk tidak mencukupi.';
      showFormGeneralError('<strong>Stok Tidak Mencukupi:</strong> ' + escapeHtml(serverNotice) + '<br><small>Mengalihkan Anda kembali ke keranjang belanja untuk menyesuaikan kuantitas...</small>');
      showToast(serverNotice, 'error');

      setTimeout(function() {
        window.location.href = 'cart.html';
      }, 2500);
      return;
    }

    // Kasus 2: Error 400 (Validasi payload)
    // Tampilkan pesan di formulir
    if (status === 400) {
      var validationMsg = errMsg || 'Data pesanan yang dimasukkan tidak valid. Silakan periksa kembali formulir.';
      showFormGeneralError(escapeHtml(validationMsg));
      showToast(validationMsg, 'error');
      resetSubmitButton();
      return;
    }

    // Kasus 3: Error 404 (Produk tidak ditemukan / dihapus)
    // Hapus dari keranjang, beri tahu pengguna
    if (status === 404) {
      var notFoundMsg = errMsg || 'Salah satu produk dalam pesanan tidak ditemukan.';

      // Coba cari product_id yang tidak ada jika tertera pada pesan error
      if (errMsg && currentItems) {
        var match = errMsg.match(/ID (\d+)/);
        if (match) {
          var missingId = parseInt(match[1]);
          var missingItem = currentItems.find(function(it) { return it.product_id === missingId; });
          if (missingItem) {
            Cart.removeItem(missingItem.slug);
          }
        }
      }

      showFormGeneralError(escapeHtml(notFoundMsg) + '<br><small>Mengalihkan ke keranjang belanja...</small>');
      showToast(notFoundMsg, 'error');

      setTimeout(function() {
        window.location.href = 'cart.html';
      }, 2000);
      return;
    }

    // Kasus 4: Error 500 / 502 atau kesalahan server lainnya
    // Tampilkan 'Pembayaran belum dapat dibuat, coba lagi.' Keranjang tetap tersimpan.
    var defaultMsg = 'Pembayaran belum dapat dibuat, coba lagi.';
    showFormGeneralError(defaultMsg);
    showToast(defaultMsg, 'error');
    resetSubmitButton();
  }

  // Mulai render tampilan checkout
  renderCheckout();

})();
