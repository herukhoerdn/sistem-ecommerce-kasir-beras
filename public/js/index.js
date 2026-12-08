// Halaman Utama & Pencarian Produk - Toko Beras
document.addEventListener('DOMContentLoaded', function() {
  // Wajibkan login pelanggan sebelum melihat katalog atau mencari produk
  if (typeof requireCustomerAuth === 'function' && !requireCustomerAuth()) {
    return;
  }

  var app = document.getElementById('app');

  // 1. Sisipkan header sebelum container #app
  document.body.insertBefore(createHeader(), app);

  // Perbarui badge jumlah keranjang
  updateCartBadge();

  var searchForm = document.getElementById('search-form');
  var searchInput = document.getElementById('search-input');
  var categoryFilter = document.getElementById('category-filter');
  var resultsInfo = document.getElementById('search-results-info');
  var productContainer = document.getElementById('product-list-container');

  var categoriesMap = {};

  // Perbarui judul dokumen toko
  if (CONFIG.STORE_NAME) {
    document.title = CONFIG.STORE_NAME + ' - Katalog Beras Berkualitas';
  }

  // 2. Muat Kategori untuk Dropdown Filter
  function loadCategories() {
    return API.getCategories()
      .then(function(categories) {
        if (!Array.isArray(categories)) return;
        categories.forEach(function(cat) {
          categoriesMap[cat.id] = cat.name;
          var opt = document.createElement('option');
          opt.value = cat.id;
          opt.textContent = cat.name;
          categoryFilter.appendChild(opt);
        });

        var currentCat = getQueryParam('category_id');
        if (currentCat) {
          categoryFilter.value = currentCat;
        }
      })
      .catch(function(err) {
        console.error('Gagal memuat kategori:', err);
      });
  }

  // 3. Render Grid Produk
  function renderProducts(products, query, categoryId) {
    var hasQuery = !!(query && query.trim());
    var hasCategory = !!categoryId;

    // Tampilkan informasi hasil pencarian/filter
    if (hasQuery || hasCategory) {
      resultsInfo.style.display = 'block';
      if (products.length === 0) {
        resultsInfo.textContent = 'Produk tidak ditemukan, coba kata kunci lain.';
      } else {
        var queryText = '';
        var catName = categoriesMap[categoryId] || 'Kategori';
        if (hasQuery && hasCategory) {
          queryText = 'Hasil untuk "' + query + '" (' + catName + '), ' + products.length + ' produk';
        } else if (hasQuery) {
          queryText = 'Hasil untuk "' + query + '", ' + products.length + ' produk';
        } else {
          queryText = 'Kategori: ' + catName + ', ' + products.length + ' produk';
        }
        resultsInfo.textContent = queryText;
      }
    } else {
      resultsInfo.style.display = 'none';
      resultsInfo.textContent = '';
    }

    // Jika tidak ada produk
    if (products.length === 0) {
      productContainer.innerHTML =
        '<div class="empty-state">' +
          '<div class="empty-state-icon">🌾</div>' +
          '<p class="empty-state-text">Produk tidak ditemukan, coba kata kunci lain.</p>' +
        '</div>';
      return;
    }

    // Buat elemen grid produk
    var grid = document.createElement('div');
    grid.className = 'product-grid';

    products.forEach(function(product) {
      var card = document.createElement('a');
      card.href = 'product.html?slug=' + encodeURIComponent(product.slug);
      card.className = 'card card-clickable product-card';
      card.style.textDecoration = 'none';
      card.style.color = 'inherit';

      var stockBadge = '';
      if (product.stock <= 0) {
        stockBadge = '<span class="product-card-stock-badge">Stok Habis</span>';
      }

      var imageUrl = product.image_url || 'img/placeholder.svg';

      if (imageUrl.startsWith('/uploads/')) {
        var backendOrigin = CONFIG.API_BASE.replace(/\/api\/?$/, '');
          imageUrl = backendOrigin + imageUrl;
      }

    card.innerHTML =
        '<img src="' + escapeHtml(imageUrl) + '" alt="' + escapeHtml(product.name) + '" class="product-card-img" loading="lazy">' +
       '<div class="product-card-body">' +
        '<h2 class="product-card-name" style="color:var(--color-text);">' + escapeHtml(product.name) + '</h2>' +
       '<div class="product-card-price">' + formatPricePerUnit(product.price, product.unit) + '</div>' +
        stockBadge +
     '</div>';

      var img = card.querySelector('.product-card-img');
      setImageFallback(img);

      grid.appendChild(card);
    });

    productContainer.innerHTML = '';
    productContainer.appendChild(grid);
  }

  // 4. Muat Produk dari API
  function loadProducts() {
    var query = getQueryParam('q') || '';
    var categoryId = getQueryParam('category_id') || '';

    showLoading(productContainer);

    var params = {};
    if (query.trim()) params.q = query.trim();
    if (categoryId) params.category_id = categoryId;

    API.getProducts(params)
      .then(function(products) {
        renderProducts(products, query.trim(), categoryId);
      })
      .catch(function(err) {
        var errMsg = (err && err.body && err.body.error) || 'Gagal memuat daftar produk. Silakan coba lagi.';
        showError(productContainer, errMsg, loadProducts);
      });
  }

  // 5. Tangani Submit Form Pencarian dan Perubahan Filter
  function executeSearch() {
    var q = searchInput.value.trim();
    var catId = categoryFilter.value;

    setQueryParam('q', q || null);
    setQueryParam('category_id', catId || null);

    loadProducts();
  }

  searchForm.addEventListener('submit', function(e) {
    e.preventDefault();
    executeSearch();
  });

  searchInput.addEventListener('keydown', function(e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      executeSearch();
    }
  });

  categoryFilter.addEventListener('change', function() {
    executeSearch();
  });

  // Dukungan tombol navigasi riwayat kembali/maju di browser
  window.addEventListener('popstate', function() {
    var q = getQueryParam('q') || '';
    var cat = getQueryParam('category_id') || '';
    searchInput.value = q;
    categoryFilter.value = cat;
    loadProducts();
  });

  // 6. Inisialisasi State Input & Muat Data
  var initialQ = getQueryParam('q') || '';
  searchInput.value = initialQ;

  // Fokus ke kotak pencarian jika diarahkan dari tombol "Cari Produk Lain" (#search-input)
  if (window.location.hash === '#search-input') {
    searchInput.focus();
  }

  // Muat kategori terlebih dahulu lalu muat produk
  loadCategories()
    .catch(function(e) {
      console.error(e);
    })
    .then(function() {
      loadProducts();
    });
});
