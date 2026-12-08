// Halaman Kelola Data Barang (admin-products.html) - Toko Beras Ummi Hj. Lilis
document.addEventListener('DOMContentLoaded', function() {
  'use strict';

  // State
  var productsCache = [];
  var categoriesCache = [];
  var categoryMap = {};
  var currentSearchQuery = '';
  var deletingProductId = null;

  // DOM Elements
  var tableContainer = document.getElementById('product-table-container');
  var pageInfoEl = document.getElementById('product-page-info');
  var ojekListContainer = document.getElementById('ojek-list-container');
  var ojekCountBadge = document.getElementById('ojek-count-badge');
  var searchInput = document.getElementById('product-search-input');

  // Data hardcode pengemudi ojek pengiriman (frontend only)
  var DELIVERY_DRIVERS = [
    { name: 'Rustandi', phone: '085740458130', vehicle: 'Motor' },
    { name: 'Tatang', phone: '0838-1234-5678', vehicle: 'Motor/Mobil' },
    { name: 'Suherman', phone: '0831-9876-5432', vehicle: 'Motor' },
    { name: 'Dadi', phone: '0832-4567-8901', vehicle: 'Motor' },
    { name: 'Rahman', phone: '0838-8765-4321', vehicle: 'Motor/Mobil' }
  ];
  var btnOpenAddModal = document.getElementById('btn-open-add-modal');
  var logoutBtn = document.getElementById('logout-btn');
  var sidebarToggleBtn = document.getElementById('sidebar-toggle-btn');
  var adminSidebar = document.getElementById('admin-sidebar');

  // Modal Form Tambah / Edit
  var productFormOverlay = document.getElementById('product-form-modal-overlay');
  var productFormTitle = document.getElementById('product-form-modal-title');
  var productFormClose = document.getElementById('product-form-modal-close');
  var productForm = document.getElementById('product-form');
  var btnCancelProductForm = document.getElementById('btn-cancel-product-form');
  var btnSaveProductForm = document.getElementById('btn-save-product-form');

  // Input Fields Form
  var inputProdId = document.getElementById('prod-id');
  var inputProdName = document.getElementById('prod-name');
  var selectProdCategory = document.getElementById('prod-category');
  var inputProdUnit = document.getElementById('prod-unit');
  var inputProdPrice = document.getElementById('prod-price');
  var inputProdStock = document.getElementById('prod-stock');
  var textareaProdDesc = document.getElementById('prod-description');
  var inputProdImg = document.getElementById('prod-image-file');
  var previewProdImg = document.getElementById('prod-image-preview');
  var currentImageURL = '';
  function getProductImageUrl(imageUrl) {
  if (!imageUrl) {
    return 'img/placeholder.svg';
  }

  if (/^https?:\/\//i.test(imageUrl)) {
    return imageUrl;
  }

  if (imageUrl.startsWith('/uploads/')) {
    var backendOrigin = CONFIG.API_BASE.replace(/\/api\/?$/, '');
    return backendOrigin + imageUrl;
  }

  return imageUrl;
}
  var textareaProdProcess = document.getElementById('prod-process');

  // Modal Konfirmasi Hapus
  var deleteModalOverlay = document.getElementById('delete-confirm-modal-overlay');
  var deleteModalClose = document.getElementById('delete-modal-close');
  var deleteModalBody = document.getElementById('delete-modal-body');
  var btnCancelDelete = document.getElementById('btn-cancel-delete');
  var btnConfirmDelete = document.getElementById('btn-confirm-delete');

  // Modal Auth Admin (JWT)
  var authModalOverlay = document.getElementById('auth-modal-overlay');
  var authForm = document.getElementById('auth-form');
  var adminEmailInput = document.getElementById('admin-email-input');
  var adminPasswordInput = document.getElementById('admin-password-input');
  var authSubmitBtn = document.getElementById('auth-submit-btn');
  var authErrorMsg = document.getElementById('auth-error-msg');
  // 1. AUTENTIKASI ADMIN (JWT

  function checkAuth() {
    var token = sessionStorage.getItem('admin_token');
    if (!token || !token.trim()) {
      showAuthModal();
    } else {
      hideAuthModal();
      initPage();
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
    if (adminPasswordInput) adminPasswordInput.value = '';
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
            authSubmitBtn.textContent = 'Masuk ke Sistem';
          }

          if (res && res.token) {
            sessionStorage.setItem('admin_token', res.token);
            if (res.user && res.user.role) {
              sessionStorage.setItem('admin_role', res.user.role);
            }
            hideAuthModal();
            initPage();
          } else {
            showAuthModal('Gagal login: Token tidak diterima dari server.');
          }
        })
        .catch(function(err) {
          if (authSubmitBtn) {
            authSubmitBtn.disabled = false;
            authSubmitBtn.textContent = 'Masuk ke Sistem';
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
      if (tableContainer) tableContainer.innerHTML = '';
      if (ojekListContainer) ojekListContainer.innerHTML = '';
      showAuthModal('Anda telah keluar.');
    });
  }

  // Hamburger toggle untuk layar kecil
  if (sidebarToggleBtn && adminSidebar) {
    sidebarToggleBtn.addEventListener('click', function() {
      if (adminSidebar.style.display === 'none' || adminSidebar.style.display === '') {
        adminSidebar.style.display = 'flex';
      } else {
        adminSidebar.style.display = 'none';
      }
    });
  }

  function handleApiError(err, retryFn) {
    if (err && (err.status === 401 || err.status === 403)) {
      sessionStorage.removeItem('admin_token');
      sessionStorage.removeItem('admin_role');
      showAuthModal('Sesi tidak valid atau telah kedaluwarsa. Silakan login kembali.');
      return;
    }

    var message = (err && err.body && err.body.error) ? err.body.error : (err && err.message ? err.message : 'Terjadi kesalahan sistem.');
    if (retryFn && tableContainer) {
      showError(tableContainer, message, retryFn);
    } else {
      showToast(message, 'error');
    }
  }

  function initPage() {
    renderDeliveryDrivers();
    loadCategories().then(function() {
      loadProducts();
    });
  }

  /**
   * Render daftar list pengemudi ojek pengiriman (data statis frontend)
   */
  function renderDeliveryDrivers() {
    if (!ojekListContainer) return;

    if (ojekCountBadge) {
      ojekCountBadge.textContent = DELIVERY_DRIVERS.length + ' Pengemudi';
    }

    var html = '';
    for (var i = 0; i < DELIVERY_DRIVERS.length; i++) {
      var driver = DELIVERY_DRIVERS[i];

      html +=
        '<li class="ojek-list-item">' +
          '<div class="ojek-list-left">' +
            '<span class="ojek-list-num">' + (i + 1) + '.</span>' +
            '<span class="ojek-list-name">' + escapeHtml(driver.name) + '</span>' +
          '</div>' +
          '<div class="ojek-list-right">' +
              '<a href="tel:' + escapeHtml(driver.phone.replace(/[^0-9+]/g, '')) + '" class="ojek-list-phone">' +
              escapeHtml(driver.phone) +
              '</a>' +
              '<span class="ojek-list-vehicle">' + escapeHtml(driver.vehicle) + '</span>' +
          '</div>' +
        '</li>';
    }

    ojekListContainer.innerHTML = html;
  }

  /**
   * Muat kategori dari GET /api/categories
   */
  function loadCategories() {
    return API.getCategories()
      .then(function(cats) {
        categoriesCache = cats || [];
        categoryMap = {};
        if (selectProdCategory) {
          selectProdCategory.innerHTML = '<option value="">-- Pilih Kategori --</option>';
        }

        for (var i = 0; i < categoriesCache.length; i++) {
          var c = categoriesCache[i];
          categoryMap[c.id] = c.name;

          if (selectProdCategory) {
            var opt = document.createElement('option');
            opt.value = c.id;
            opt.textContent = c.name;
            selectProdCategory.appendChild(opt);
          }
        }
      })
      .catch(function(err) {
        console.warn('Gagal memuat kategori:', err);
      });
  }

  /**
   * Muat daftar produk dari GET /api/products
   */
  function loadProducts() {
    showLoading(tableContainer);

    API.getProducts({ limit: 100 })
      .then(function(products) {
        productsCache = products || [];
        applyFilterAndRender();
      })
      .catch(function(err) {
        handleApiError(err, function() {
          loadProducts();
        });
      });
  }

  // Live search input
  if (searchInput) {
    searchInput.addEventListener('input', function() {
      currentSearchQuery = this.value.trim().toLowerCase();
      applyFilterAndRender();
    });
  }

  function applyFilterAndRender() {
    var filtered = productsCache.slice();

    if (currentSearchQuery) {
      filtered = filtered.filter(function(p) {
        var name = (p.name || '').toLowerCase();
        var catName = (categoryMap[p.category_id] || '').toLowerCase();
        var desc = (p.description || '').toLowerCase();
        return name.indexOf(currentSearchQuery) !== -1 ||
               catName.indexOf(currentSearchQuery) !== -1 ||
               desc.indexOf(currentSearchQuery) !== -1;
      });
    }

    renderProductTable(filtered);
  }
  // 3. RENDER TABEL DATA BARAN

  function renderProductTable(products) {
    var totalCount = products.length;
    if (pageInfoEl) {
      if (totalCount === 0) {
        pageInfoEl.textContent = 'Menampilkan 0 data produk';
      } else {
        pageInfoEl.textContent = 'Menampilkan 1 sampai ' + totalCount + ' dari ' + totalCount + ' data produk';
      }
    }

    if (!products || products.length === 0) {
      var emptyMsg = currentSearchQuery ? 'Tidak ada produk yang cocok dengan pencarian.' : 'Belum ada data produk tersedia.';
      tableContainer.innerHTML =
        '<div class="empty-state" style="background: #ffffff; border-radius: 8px; padding: 48px 16px; border: 1px solid #e5e7eb; text-align: center;">' +
          '<div style="font-size: 2.5rem; margin-bottom: 8px;">📦</div>' +
          '<p style="font-size: 0.95rem; font-weight: 600; color: #4b5563;">' + escapeHtml(emptyMsg) + '</p>' +
        '</div>';
      return;
    }

    var html =
      '<div class="product-table-card">' +
        '<table class="product-table">' +
          '<thead>' +
            '<tr>' +
              '<th class="col-num">NO <span class="sort-icon">⇅</span></th>' +
              '<th>NAMA PRODUK <span class="sort-icon">⇅</span></th>' +
              '<th>KATEGORI <span class="sort-icon">⇅</span></th>' +
              '<th>HARGA <span class="sort-icon">⇅</span></th>' +
              '<th>STOK <span class="sort-icon">⇅</span></th>' +
              '<th>SATUAN <span class="sort-icon">⇅</span></th>' +
              '<th>DESKRIPSI <span class="sort-icon">⇅</span></th>' +
              '<th>GAMBAR PRODUK <span class="sort-icon">⇅</span></th>' +
              '<th style="text-align: center;">AKSI <span class="sort-icon">⇅</span></th>' +
            '</tr>' +
          '</thead>' +
          '<tbody>';

    for (var i = 0; i < products.length; i++) {
      var p = products[i];
      var catName = categoryMap[p.category_id] || (p.category_id ? ('Kategori #' + p.category_id) : 'Umum');
      var unitText = p.unit || 'Kg';
      var descText = p.description ? p.description : '-';
      var imgSrc = getProductImageUrl(p.image_url);

      html +=
        '<tr>' +
          '<td class="col-num">' + (i + 1) + '</td>' +
          '<td class="col-name">' + escapeHtml(p.name) + '</td>' +
          '<td><span class="category-pill">' + escapeHtml(catName) + '</span></td>' +
          '<td class="col-price">' + formatRupiah(p.price) + '</td>' +
          '<td><span class="col-stock-num">' + p.stock + '</span> <span class="col-stock-label">stok</span></td>' +
          '<td class="col-unit">' + escapeHtml(unitText) + '</td>' +
          '<td class="col-desc">' + escapeHtml(descText) + '</td>' +
          '<td>' +
            '<div class="product-thumb-box" title="' + escapeHtml(p.name) + '">' +
              '<img src="' + escapeHtml(imgSrc) + '" class="product-thumb-img" alt="' + escapeHtml(p.name) + '" onerror="this.onerror=null;this.src=\'img/placeholder.svg\';">' +
            '</div>' +
          '</td>' +
          '<td>' +
            '<div class="action-btn-group">' +
              '<button type="button" class="btn-action-icon btn-edit-product" data-prod-id="' + p.id + '" title="Edit Produk">' +
                '✏️' +
              '</button>' +
              '<button type="button" class="btn-action-icon btn-delete-product" data-prod-id="' + p.id + '" title="Hapus Produk">' +
                '🗑️' +
              '</button>' +
            '</div>' +
          '</td>' +
        '</tr>';
    }

    html +=
          '</tbody>' +
        '</table>' +
      '</div>';

    tableContainer.innerHTML = html;

    // Pasang listener tombol Edit
    var editBtns = tableContainer.querySelectorAll('.btn-edit-product');
    editBtns.forEach(function(btn) {
      btn.addEventListener('click', function() {
        var id = this.getAttribute('data-prod-id');
        openEditProductModal(id);
      });
    });

    // Pasang listener tombol Hapus
    var deleteBtns = tableContainer.querySelectorAll('.btn-delete-product');
    deleteBtns.forEach(function(btn) {
      btn.addEventListener('click', function() {
        var id = this.getAttribute('data-prod-id');
        openDeleteConfirmModal(id);
      });
    });
  }

  if (btnOpenAddModal) {
    btnOpenAddModal.addEventListener('click', function() {
      openAddProductModal();
    });
  }

  function openAddProductModal() {
    productForm.reset();
    inputProdId.value = '';
    inputProdUnit.value = 'Kg';
    inputProdImg.value = '';
    currentImageURL = '';
    previewProdImg.src = 'img/placeholder.svg';
    productFormTitle.textContent = 'Tambah Produk';
    btnSaveProductForm.textContent = 'Simpan Produk';

    productFormOverlay.classList.add('show');
    setTimeout(function() {
      if (inputProdName) inputProdName.focus();
    }, 100);
  }

  function openEditProductModal(productId) {
    var idNum = parseInt(productId, 10);
    var product = null;
    for (var i = 0; i < productsCache.length; i++) {
      if (productsCache[i].id === idNum) {
        product = productsCache[i];
        break;
      }
    }

    if (!product) {
      showToast('Data produk tidak ditemukan.', 'error');
      return;
    }

    productForm.reset();
    inputProdId.value = product.id;
    inputProdName.value = product.name || '';
    selectProdCategory.value = product.category_id || '';
    inputProdUnit.value = product.unit || 'Kg';
    inputProdPrice.value = product.price || 0;
    inputProdStock.value = product.stock !== undefined ? product.stock : 0;
    textareaProdDesc.value = product.description || '';
    inputProdImg.value = '';
    currentImageURL = product.image_url || '';
    previewProdImg.src = getProductImageUrl(currentImageURL);
    textareaProdProcess.value = product.production_process || '';

    productFormTitle.textContent = 'Edit Data Produk';
    btnSaveProductForm.textContent = 'Perbarui Produk';

    productFormOverlay.classList.add('show');
    setTimeout(function() {
      if (inputProdName) inputProdName.focus();
    }, 100);
  }

  function closeProductFormModal() {
    productFormOverlay.classList.remove('show');
  }

  if (productFormClose) {
    productFormClose.addEventListener('click', closeProductFormModal);
  }
  if (btnCancelProductForm) {
    btnCancelProductForm.addEventListener('click', closeProductFormModal);
  }
  productFormOverlay.addEventListener('click', function(e) {
    if (e.target === productFormOverlay) {
      closeProductFormModal();
    }
  });
  // Preview gambar ketika file dipilih

  // Preview gambar ketika file dipilih
  if (inputProdImg) {
    inputProdImg.addEventListener('change', function() {
      var file = this.files[0];

      if (!file) return;

      if (file.size > 5 * 1024 * 1024) {
        showToast('Ukuran gambar maksimal 5 MB.', 'error');
        this.value = '';
        return;
      }

      var allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];

      if (!allowedTypes.includes(file.type)) {
        showToast('Format gambar harus JPG, PNG, atau WEBP.', 'error');
        this.value = '';
        return;
      }

      previewProdImg.src = URL.createObjectURL(file);
    });
  }

  // Submit Form Tambah / Edit Produk
  if (productForm) {
    productForm.addEventListener('submit', async function(e) {
      e.preventDefault();

      var nameVal = inputProdName.value.trim();
      var categoryVal = selectProdCategory.value;
      var unitVal = inputProdUnit.value.trim();
      var priceVal = parseFloat(inputProdPrice.value);
      var stockVal = parseFloat(inputProdStock.value);
      var descVal = textareaProdDesc.value.trim();
      var processVal = textareaProdProcess.value.trim();

      // Validasi input
      if (!nameVal) {
        showToast('Nama produk wajib diisi.', 'error');
        inputProdName.focus();
        return;
      }

      if (!categoryVal) {
        showToast('Pilih kategori produk terlebih dahulu.', 'error');
        selectProdCategory.focus();
        return;
      }

      if (isNaN(priceVal) || priceVal <= 0) {
        showToast('Harga produk harus lebih dari 0.', 'error');
        inputProdPrice.focus();
        return;
      }

      if (isNaN(stockVal) || stockVal < 0) {
        showToast('Stok tidak boleh negatif.', 'error');
        inputProdStock.focus();
        return;
      }

      var isEdit = Boolean(inputProdId.value);
      var prodId = isEdit
        ? parseInt(inputProdId.value, 10)
        : null;

      btnSaveProductForm.disabled = true;
      btnSaveProductForm.textContent = isEdit
        ? 'Menyimpan Perubahan...'
        : 'Menambahkan...';

      try {
        // Upload gambar baru jika admin memilih file
        if (inputProdImg.files.length > 0) {
          var uploadResult = await API.uploadProductImage(
            inputProdImg.files[0]
          );

          currentImageURL = uploadResult.image_url;
        }

        var payload = {
          name: nameVal,
          category_id: parseInt(categoryVal, 10),
          unit: unitVal || 'kg',
          price: priceVal,
          stock: stockVal,
          description: descVal,
          image_url: currentImageURL || 'img/placeholder.svg',
          production_process: processVal
        };

        if (isEdit) {
          await API.updateProduct(prodId, payload);
        } else {
          await API.createProduct(payload);
        }

        showToast(
          isEdit
            ? 'Produk berhasil diperbarui!'
            : 'Produk berhasil ditambahkan!',
          'success'
        );

        closeProductFormModal();
        loadProducts();

      } catch (err) {
        var errMsg = (err && err.body && err.body.error)
          ? err.body.error
          : (err && err.message
            ? err.message
            : 'Gagal menyimpan produk.');

        showToast(errMsg, 'error');

      } finally {
        btnSaveProductForm.disabled = false;
        btnSaveProductForm.textContent = isEdit
          ? 'Perbarui Produk'
          : 'Simpan Produk';
      }
    });
  }
  function openDeleteConfirmModal(productId) {
    var idNum = parseInt(productId, 10);
    var product = null;
    for (var i = 0; i < productsCache.length; i++) {
      if (productsCache[i].id === idNum) {
        product = productsCache[i];
        break;
      }
    }

    if (!product) {
      showToast('Data produk tidak ditemukan.', 'error');
      return;
    }

    deletingProductId = idNum;
    deleteModalBody.innerHTML =
      'Apakah Anda yakin ingin menghapus produk <strong>"' + escapeHtml(product.name) + '"</strong>?<br><br>' +
      '<span style="font-size: 0.84rem; color: #6b7280;">Data produk yang dihapus tidak dapat dipulihkan kembali.</span>';

    deleteModalOverlay.classList.add('show');
  }

  function closeDeleteModal() {
    deleteModalOverlay.classList.remove('show');
    deletingProductId = null;
  }

  if (deleteModalClose) deleteModalClose.addEventListener('click', closeDeleteModal);
  if (btnCancelDelete) btnCancelDelete.addEventListener('click', closeDeleteModal);
  deleteModalOverlay.addEventListener('click', function(e) {
    if (e.target === deleteModalOverlay) closeDeleteModal();
  });

  if (btnConfirmDelete) {
    btnConfirmDelete.addEventListener('click', function() {
      if (!deletingProductId) return;

      btnConfirmDelete.disabled = true;
      btnConfirmDelete.textContent = 'Menghapus...';

      API.deleteProduct(deletingProductId)
        .then(function() {
          btnConfirmDelete.disabled = false;
          btnConfirmDelete.textContent = 'Hapus Produk';
          showToast('Produk berhasil dihapus.', 'success');
          closeDeleteModal();
          loadProducts();
        })
        .catch(function(err) {
          btnConfirmDelete.disabled = false;
          btnConfirmDelete.textContent = 'Hapus Produk';
          var errMsg = (err && err.body && err.body.error) ? err.body.error : (err && err.message ? err.message : 'Gagal menghapus produk.');
          showToast(errMsg, 'error');
        });
    });
  }

  // Mulai autentikasi
  checkAuth();
});
