// Halaman Keranjang Belanja Toko Beras
(function() {
  'use strict';

  // Wajibkan login pelanggan sebelum melihat keranjang belanja
  if (typeof requireCustomerAuth === 'function' && !requireCustomerAuth()) {
    return;
  }

  // 1. Sisipkan header sebelum container utama #app
  var appEl = document.getElementById('app');
  if (appEl) {
    document.body.insertBefore(createHeader(), appEl);
  }

  var cartContentEl = document.getElementById('cart-content');
  var cartItems = [];
  var productMap = {}; // slug -> data produk terbaru dari API

  /**
   * Format pembulatan kelipatan 0.5
   */
  function normalizeQty(val) {
    return Math.round(val * 2) / 2;
  }

  /**
   * Tampilkan tampilan keranjang kosong
   */
  function renderEmptyCart() {
    if (!cartContentEl) return;
    cartContentEl.innerHTML =
      '<div class="empty-state">' +
        '<div class="empty-state-icon">🛒</div>' +
        '<h2 class="empty-state-text">Keranjang Belanja Kosong</h2>' +
        '<p style="color: var(--color-text-light); margin-bottom: 20px;">Anda belum menambahkan beras ke keranjang belanja.</p>' +
        '<a href="index.html" class="btn btn-primary btn-lg">Mulai Belanja</a>' +
      '</div>';
    updateCartBadge();
  }

  /**
   * Hitung dan perbarui ringkasan total belanja
   */
  function updateSummary() {
    var totalQty = 0;
    var totalPrice = 0;

    cartItems.forEach(function(item) {
      totalQty += item.quantity;
      totalPrice += (item.price * item.quantity);
    });

    var summaryQtyEl = document.getElementById('summary-total-qty');
    var summaryPriceEl = document.getElementById('summary-total-price');
    var checkoutBtn = document.getElementById('btn-checkout');

    if (summaryQtyEl) {
      summaryQtyEl.textContent = normalizeQty(totalQty) + ' kg';
    }
    if (summaryPriceEl) {
      summaryPriceEl.textContent = formatRupiah(totalPrice);
    }
    if (checkoutBtn) {
      checkoutBtn.disabled = cartItems.length === 0;
    }
  }

  /**
   * Render daftar item keranjang dan ringkasan
   */
  function renderCart(globalWarnings) {
    if (!cartContentEl) return;

    if (!cartItems || cartItems.length === 0) {
      renderEmptyCart();
      return;
    }

    var html = '';

    // Tampilkan peringatan stok global jika ada
    if (globalWarnings && globalWarnings.length > 0) {
      globalWarnings.forEach(function(w) {
        html += '<div class="stock-warning">' + escapeHtml(w) + '</div>';
      });
    }

    html += '<div class="cart-items-container">';

    cartItems.forEach(function(item) {
      var prod = productMap[item.slug] || {};
      var stock = typeof prod.stock === 'number' ? prod.stock : 999;
      var unit = item.unit || 'kg';
      var subtotal = item.price * item.quantity;

      html += '<div class="cart-item" data-slug="' + escapeHtml(item.slug) + '">';
      html += '  <img src="' + escapeHtml(item.image_url || 'img/placeholder.svg') + '" alt="' + escapeHtml(item.name) + '" class="cart-item-img">';
      html += '  <div class="cart-item-info">';
      html += '    <h2 class="cart-item-name">' + escapeHtml(item.name) + '</h2>';
      html += '    <div class="cart-item-price">' + formatPricePerUnit(item.price, unit) + '</div>';
      html += '    <div class="cart-item-actions">';
      html += '      <div class="qty-control">';
      html += '        <button type="button" class="qty-btn btn-qty-minus" aria-label="Kurangi jumlah" ' + (item.quantity <= 0.5 ? 'disabled' : '') + '>−</button>';
      html += '        <input type="number" class="qty-input" min="0.5" step="0.5" max="' + stock + '" value="' + item.quantity + '" aria-label="Jumlah dalam ' + escapeHtml(unit) + '">';
      html += '        <button type="button" class="qty-btn btn-qty-plus" aria-label="Tambah jumlah" ' + (item.quantity >= stock ? 'disabled' : '') + '>+</button>';
      html += '      </div>';
      html += '      <button type="button" class="cart-item-remove">Hapus</button>';
      html += '    </div>';
      html += '    <div class="cart-item-subtotal">Subtotal: <span class="subtotal-val">' + formatRupiah(subtotal) + '</span></div>';
      if (item.stockWarning) {
        html += '    <div class="cart-item-warning">' + escapeHtml(item.stockWarning) + '</div>';
      }
      html += '  </div>';
      html += '</div>';
    });

    html += '</div>'; // .cart-items-container

    // Ringkasan belanja
    var estimatedTotal = Cart.getEstimatedTotal();
    var totalQty = cartItems.reduce(function(sum, it) { return sum + it.quantity; }, 0);

    html += '<div class="cart-summary">';
    html += '  <h2 style="font-size: 1.15rem; font-weight: 700; margin-bottom: 16px;">Ringkasan Belanja</h2>';
    html += '  <div class="cart-summary-row">';
    html += '    <span>Total Jumlah</span>';
    html += '    <span id="summary-total-qty">' + normalizeQty(totalQty) + ' kg</span>';
    html += '  </div>';
    html += '  <div class="cart-summary-row cart-summary-total">';
    html += '    <span>Estimasi Total</span>';
    html += '    <span id="summary-total-price">' + formatRupiah(estimatedTotal) + '</span>';
    html += '  </div>';
    html += '  <p class="cart-summary-note">* Total akhir dihitung saat pesanan dibuat.</p>';
    html += '  <div style="margin-top: 20px; display: flex; flex-direction: column; gap: 10px;">';
    html += '    <a href="checkout.html" class="btn btn-primary btn-block btn-lg" id="btn-checkout">Lanjut ke Pembayaran</a>';
    html += '    <a href="index.html" class="btn btn-secondary btn-block">Lanjut Belanja</a>';
    html += '  </div>';
    html += '</div>';

    cartContentEl.innerHTML = html;

    // Pasang fallback gambar rusak
    cartContentEl.querySelectorAll('.cart-item-img').forEach(function(img) {
      setImageFallback(img);
    });

    // Pasang event listener untuk interaksi kuantitas & hapus
    bindCartEvents();
  }

  /**
   * Bind event listener untuk tombol dan input di setiap cart-item
   */
  function bindCartEvents() {
    var itemElements = cartContentEl.querySelectorAll('.cart-item');

    itemElements.forEach(function(itemEl) {
      var slug = itemEl.getAttribute('data-slug');
      var minusBtn = itemEl.querySelector('.btn-qty-minus');
      var plusBtn = itemEl.querySelector('.btn-qty-plus');
      var qtyInput = itemEl.querySelector('.qty-input');
      var removeBtn = itemEl.querySelector('.cart-item-remove');
      var subtotalValEl = itemEl.querySelector('.subtotal-val');
      var warningEl = itemEl.querySelector('.cart-item-warning');

      function getItemData() {
        for (var i = 0; i < cartItems.length; i++) {
          if (cartItems[i].slug === slug) return cartItems[i];
        }
        return null;
      }

      function getMaxStock() {
        var prod = productMap[slug];
        return (prod && typeof prod.stock === 'number') ? prod.stock : 999;
      }

      function updateItemUI(newQty) {
        var it = getItemData();
        if (!it) return;

        var maxStock = getMaxStock();
        it.quantity = newQty;
        Cart.updateQuantity(slug, newQty);

        qtyInput.value = newQty;
        minusBtn.disabled = (newQty <= 0.5);
        plusBtn.disabled = (newQty >= maxStock);

        if (subtotalValEl) {
          subtotalValEl.textContent = formatRupiah(it.price * newQty);
        }

        // Hapus pesan warning jika jumlah sudah sesuai stok
        if (warningEl && newQty <= maxStock) {
          warningEl.style.display = 'none';
        }

        updateSummary();
        updateCartBadge();
      }

      // Tombol Minus
      if (minusBtn) {
        minusBtn.addEventListener('click', function() {
          var it = getItemData();
          if (!it) return;
          var nextVal = normalizeQty(it.quantity - 0.5);
          if (nextVal < 0.5) nextVal = 0.5;
          updateItemUI(nextVal);
        });
      }

      // Tombol Plus
      if (plusBtn) {
        plusBtn.addEventListener('click', function() {
          var it = getItemData();
          if (!it) return;
          var maxStock = getMaxStock();
          var nextVal = normalizeQty(it.quantity + 0.5);
          if (nextVal > maxStock) {
            nextVal = maxStock;
            showToast('Jumlah maksimal sesuai stok (' + maxStock + ' ' + (it.unit || 'kg') + ').', 'warning');
          }
          updateItemUI(nextVal);
        });
      }

      // Input manual
      if (qtyInput) {
        var handleInputChange = function() {
          var it = getItemData();
          if (!it) return;
          var maxStock = getMaxStock();
          var val = parseFloat(qtyInput.value);

          if (isNaN(val) || val < 0.5) {
            val = 0.5;
          } else if (val > maxStock) {
            val = maxStock;
            showToast('Jumlah melebihi stok yang tersedia (' + maxStock + '). Disesuaikan ke stok maksimal.', 'warning');
          } else {
            val = normalizeQty(val);
          }

          updateItemUI(val);
        };

        qtyInput.addEventListener('change', handleInputChange);
        qtyInput.addEventListener('blur', handleInputChange);
      }

      // Tombol Hapus
      if (removeBtn) {
        removeBtn.addEventListener('click', function() {
          var it = getItemData();
          var itemName = it ? it.name : 'Produk';

          Cart.removeItem(slug);

          // Hapus dari cartItems lokal
          cartItems = cartItems.filter(function(item) {
            return item.slug !== slug;
          });

          updateCartBadge();
          showToast('"' + itemName + '" berhasil dihapus dari keranjang.', 'info');

          // Hapus elemen DOM dengan animasi halus atau re-render
          itemEl.remove();

          if (cartItems.length === 0) {
            renderEmptyCart();
          } else {
            updateSummary();
          }
        });
      }
    });
  }

  /**
   * Inisialisasi: baca dari localStorage dan sinkronisasi dengan data server
   */
  function initCart() {
    cartItems = Cart.getItems();

    if (!cartItems || cartItems.length === 0) {
      renderEmptyCart();
      return;
    }

    showLoading(cartContentEl);

    // Refresh setiap item dari server untuk mendapatkan harga & stok terbaru
    var refreshPromises = cartItems.map(function(item) {
      return API.getProduct(item.slug)
        .then(function(product) {
          return { slug: item.slug, product: product, error: null };
        })
        .catch(function(err) {
          return { slug: item.slug, product: null, error: err };
        });
    });

    Promise.all(refreshPromises).then(function(results) {
      var globalWarnings = [];
      var removedProducts = [];
      var storageUpdated = false;

      results.forEach(function(res) {
        var itemIndex = -1;
        for (var i = 0; i < cartItems.length; i++) {
          if (cartItems[i].slug === res.slug) {
            itemIndex = i;
            break;
          }
        }
        if (itemIndex === -1) return;

        var currentItem = cartItems[itemIndex];

        // Kasus 1: Error 404 (Produk sudah dihapus / tidak ada)
        if (res.error) {
          if (res.error.status === 404) {
            removedProducts.push(currentItem.name);
            Cart.removeItem(currentItem.slug);
            cartItems.splice(itemIndex, 1);
          }
          return;
        }

        var latestProduct = res.product;
        productMap[latestProduct.slug] = latestProduct;

        // Perbarui data harga & info dari server
        if (
          currentItem.price !== latestProduct.price ||
          currentItem.name !== latestProduct.name ||
          currentItem.unit !== latestProduct.unit ||
          currentItem.product_id !== latestProduct.id
        ) {
          currentItem.price = latestProduct.price;
          currentItem.name = latestProduct.name;
          currentItem.unit = latestProduct.unit || 'kg';
          currentItem.product_id = latestProduct.id;
          storageUpdated = true;
        }

        // Kasus 2: Stok habis (stok <= 0)
        if (latestProduct.stock <= 0) {
          removedProducts.push(currentItem.name + ' (stok habis)');
          Cart.removeItem(currentItem.slug);
          cartItems.splice(itemIndex, 1);
        }
        // Kasus 3: Stok kurang dari jumlah di keranjang
        else if (latestProduct.stock < currentItem.quantity) {
          var oldQty = currentItem.quantity;
          currentItem.quantity = latestProduct.stock;
          Cart.updateQuantity(currentItem.slug, latestProduct.stock);

          var warnText = 'Stok "' + currentItem.name + '" hanya tersisa ' + latestProduct.stock + ' ' + (currentItem.unit || 'kg') + '. Jumlah disesuaikan dari ' + oldQty + ' menjadi ' + latestProduct.stock + ' ' + (currentItem.unit || 'kg') + '.';
          globalWarnings.push(warnText);
          currentItem.stockWarning = 'Jumlah disesuaikan dengan stok tersedia (' + latestProduct.stock + ' ' + (currentItem.unit || 'kg') + ')';
          storageUpdated = true;
        }
      });

      // Simpan perubahan data harga/nama terbaru jika ada
      if (storageUpdated && Cart._write) {
        Cart._write(cartItems);
      }

      updateCartBadge();

      // Jika setelah pembersihan keranjang menjadi kosong
      if (cartItems.length === 0) {
        renderEmptyCart();
        if (removedProducts.length > 0) {
          showToast('Produk: ' + removedProducts.join(', ') + ' sudah tidak tersedia dan telah dihapus dari keranjang.', 'warning');
        }
        return;
      }

      // Notifikasi jika ada produk yang dihapus karena 404 / stok habis
      if (removedProducts.length > 0) {
        showToast('Produk: ' + removedProducts.join(', ') + ' sudah tidak tersedia dan telah dihapus dari keranjang.', 'warning');
      }

      // Render keranjang belanja
      renderCart(globalWarnings);
    }).catch(function(err) {
      console.error('Error menyinkronkan keranjang:', err);
      // Jika terjadi kesalahan jaringan, tetap tampilkan data lokal
      renderCart();
    });
  }

  // Mulai inisialisasi keranjang
  initCart();

})();
