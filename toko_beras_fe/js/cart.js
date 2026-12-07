// Manajemen keranjang di localStorage

var Cart = {
  STORAGE_KEY: 'cart',
  ORDERS_KEY: 'orders',

  /**
   * Kunci penyimpanan dinamis per user:
   * - Pengguna login: cart_user_<id>
   * - Pengunjung tamu: cart_guest
   */
  _getCartKey: function() {
    try {
      var raw = sessionStorage.getItem('customer_user');
      if (raw) {
        var user = JSON.parse(raw);
        if (user && user.id) {
          return 'cart_user_' + user.id;
        }
      }
    } catch (e) {}
    return 'cart_guest';
  },

  /**
   * Kunci riwayat order per user
   */
  _getOrdersKey: function() {
    try {
      var raw = sessionStorage.getItem('customer_user');
      if (raw) {
        var user = JSON.parse(raw);
        if (user && user.id) {
          return 'orders_user_' + user.id;
        }
      }
    } catch (e) {}
    return 'orders_guest';
  },

  /**
   * Baca keranjang dari localStorage
   */
  _read: function() {
    try {
      var key = this._getCartKey();
      var data = localStorage.getItem(key);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.error('Error membaca keranjang:', e);
      return [];
    }
  },

  /**
   * Simpan keranjang ke localStorage
   */
  _write: function(items) {
    try {
      var key = this._getCartKey();
      localStorage.setItem(key, JSON.stringify(items));
    } catch (e) {
      console.error('Error menyimpan keranjang:', e);
    }
  },

  /**
   * Ambil semua item di keranjang
   */
  getItems: function() {
    return this._read();
  },

  /**
   * Tambah produk ke keranjang.
   * Jika sudah ada, jumlah ditambah tapi tidak melebihi stok.
   * Return true jika berhasil, false jika melebihi stok.
   */
  addItem: function(product, quantity) {
    var items = this._read();
    var existing = null;
    for (var i = 0; i < items.length; i++) {
      if (items[i].slug === product.slug) {
        existing = items[i];
        break;
      }
    }

    if (existing) {
      var newQty = existing.quantity + quantity;
      if (newQty > product.stock) {
        return false;
      }
      existing.quantity = newQty;
      // Perbarui data produk untuk jaga-jaga
      existing.price = product.price;
      existing.name = product.name;
      existing.image_url = product.image_url;
      existing.unit = product.unit;
      existing.product_id = product.id;
    } else {
      if (quantity > product.stock) {
        return false;
      }
      items.push({
        product_id: product.id,
        slug: product.slug,
        name: product.name,
        price: product.price,
        unit: product.unit || 'kg',
        image_url: product.image_url,
        quantity: quantity
      });
    }

    this._write(items);
    return true;
  },

  /**
   * Perbarui jumlah item berdasarkan slug
   */
  updateQuantity: function(slug, quantity) {
    var items = this._read();
    for (var i = 0; i < items.length; i++) {
      if (items[i].slug === slug) {
        if (quantity <= 0) {
          items.splice(i, 1);
        } else {
          items[i].quantity = quantity;
        }
        this._write(items);
        return;
      }
    }
  },

  /**
   * Hapus item dari keranjang
   */
  removeItem: function(slug) {
    var items = this._read().filter(function(i) { return i.slug !== slug; });
    this._write(items);
  },

  /**
   * Kosongkan keranjang
   */
  clear: function() {
    this._write([]);
  },

  /**
   * Jumlah jenis item di keranjang
   */
  getCount: function() {
    return this._read().length;
  },

  /**
   * Estimasi total (harga dari localStorage, bukan dari server)
   */
  getEstimatedTotal: function() {
    return this._read().reduce(function(sum, item) {
      return sum + (item.price * item.quantity);
    }, 0);
  },

  /**
   * Dapatkan jumlah item tertentu di keranjang
   */
  getItemQuantity: function(slug) {
    var items = this._read();
    for (var i = 0; i < items.length; i++) {
      if (items[i].slug === slug) return items[i].quantity;
    }
    return 0;
  },

  /**
   * Simpan ID pesanan ke riwayat
   */
  saveOrderId: function(orderId) {
    try {
      var orders = this.getOrderIds();
      // Hindari duplikat
      if (orders.indexOf(orderId) === -1) {
        orders.unshift(orderId);
      }
      if (orders.length > CONFIG.MAX_SAVED_ORDERS) {
        orders.length = CONFIG.MAX_SAVED_ORDERS;
      }
      localStorage.setItem(this._getOrdersKey(), JSON.stringify(orders));
    } catch (e) {
      console.error('Error menyimpan ID pesanan:', e);
    }
  },

  /**
   * Ambil daftar ID pesanan tersimpan
   */
  getOrderIds: function() {
    try {
      var data = localStorage.getItem(this._getOrdersKey());
      return data ? JSON.parse(data) : [];
    } catch (e) {
      return [];
    }
  }
};
