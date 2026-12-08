// API layer – semua panggilan jaringan lewat sini
// Mendukung backend Go (PostgreSQL, JWT) serta fallback mode mock jika CONFIG.USE_MOCK === true

// DATA MOCK (Fallback untuk pengembangan)
var MOCK_CATEGORIES = [
  { id: 1, name: 'Premium' },
  { id: 2, name: 'Medium' },
  { id: 3, name: 'Spesial' }
];

var MOCK_PRODUCTS = [
  {
    id: 1, name: 'Beras Pandan Wangi', slug: 'beras-pandan-wangi',
    description: 'Beras premium dengan aroma pandan alami yang khas. Butiran panjang dan pulen saat dimasak. Cocok untuk nasi putih sehari-hari maupun hidangan spesial.',
    image_url: 'img/placeholder.svg',
    production_process: 'Panen padi\nDijemur di bawah sinar matahari\nDigiling dengan mesin modern\nJadi beras siap kemas',
    price: 14000, stock: 50, category_id: 1, unit: 'kg',
    created_at: '2026-01-15T08:00:00Z'
  },
  {
    id: 2, name: 'Beras IR64', slug: 'beras-ir64',
    description: 'Beras medium kualitas baik dengan harga terjangkau. Tekstur agak pera, cocok untuk nasi goreng dan nasi uduk.',
    image_url: 'img/placeholder.svg',
    production_process: 'Panen padi\nDijemur\nDigiling mesin\nJadi beras',
    price: 11000, stock: 100, category_id: 2, unit: 'kg',
    created_at: '2026-02-10T08:00:00Z'
  },
  {
    id: 3, name: 'Beras Rojolele', slug: 'beras-rojolele',
    description: 'Beras premium asal Solo dengan butiran besar dan pulen. Aroma harum alami menjadikan nasi lebih nikmat.',
    image_url: 'img/placeholder.svg',
    production_process: 'Panen padi\nDijemur\nDigiling mesin\nJadi beras',
    price: 15000, stock: 30, category_id: 1, unit: 'kg',
    created_at: '2026-03-05T08:00:00Z'
  },
  {
    id: 4, name: 'Beras Cianjur', slug: 'beras-cianjur',
    description: 'Beras Cianjur asli dari kaki Gunung Gede. Terkenal pulen dan wangi. Pilihan keluarga Indonesia sejak dulu.',
    image_url: 'img/placeholder.svg',
    production_process: 'Panen padi\nDijemur\nDigiling mesin\nJadi beras',
    price: 13500, stock: 45, category_id: 1, unit: 'kg',
    created_at: '2026-03-20T08:00:00Z'
  },
  {
    id: 5, name: 'Beras Merah Organik', slug: 'beras-merah',
    description: 'Beras merah organik kaya serat dan nutrisi. Baik untuk diet dan gaya hidup sehat. Rasa sedikit nutty.',
    image_url: 'img/placeholder.svg',
    production_process: 'Panen padi\nDijemur alami\nDigiling mesin\nJadi beras',
    price: 18000, stock: 20, category_id: 3, unit: 'kg',
    created_at: '2026-04-01T08:00:00Z'
  },
  {
    id: 6, name: 'Beras Ketan Putih', slug: 'beras-ketan-putih',
    description: 'Beras ketan putih untuk kue tradisional, lemper, dan tape. Lengket sempurna saat dikukus.',
    image_url: 'img/placeholder.svg',
    production_process: 'Panen padi ketan\nDijemur\nDigiling mesin\nJadi beras ketan',
    price: 16000, stock: 25, category_id: 3, unit: 'kg',
    created_at: '2026-04-15T08:00:00Z'
  },
  {
    id: 7, name: 'Beras Slyp Super', slug: 'beras-slyp-super',
    description: 'Beras medium super bersih dan putih. Proses slyp ganda menghasilkan beras tanpa kulit ari. Harga ekonomis.',
    image_url: 'img/placeholder.svg',
    production_process: 'Panen padi\nDijemur\nDigiling mesin dua kali\nJadi beras',
    price: 12000, stock: 80, category_id: 2, unit: 'kg',
    created_at: '2026-05-01T08:00:00Z'
  },
  {
    id: 8, name: 'Beras Organik Premium', slug: 'beras-organik',
    description: 'Beras organik premium ditanam tanpa pestisida. Sangat cocok untuk keluarga yang peduli kesehatan. Saat ini sedang habis.',
    image_url: 'img/placeholder.svg',
    production_process: 'Panen padi organik\nDijemur alami\nDigiling mesin\nJadi beras',
    price: 22000, stock: 0, category_id: 1, unit: 'kg',
    created_at: '2026-05-15T08:00:00Z'
  }
];

// MOCK STORE – state pesanan & notifikasi di localStorage
var MOCK_STORE_KEY = 'mock_store';

var MockStore = {
  _getStore: function() {
    try {
      var data = localStorage.getItem(MOCK_STORE_KEY);
      if (data) return JSON.parse(data);
    } catch (e) {}
    return { orders: {}, notifications: [], nextOrderId: 1001, nextNotifId: 1 };
  },

  _save: function(store) {
    try { localStorage.setItem(MOCK_STORE_KEY, JSON.stringify(store)); } catch (e) {}
  },

  createOrder: function(data) {
    var store = this._getStore();
    var orderId = store.nextOrderId++;
    var totalPrice = 0;
    var items = [];

    for (var i = 0; i < data.items.length; i++) {
      var reqItem = data.items[i];
      var product = null;
      for (var j = 0; j < MOCK_PRODUCTS.length; j++) {
        if (MOCK_PRODUCTS[j].id === reqItem.product_id) { product = MOCK_PRODUCTS[j]; break; }
      }
      if (!product) {
        return { error: true, status: 404, body: { error: 'Produk dengan ID ' + reqItem.product_id + ' tidak ditemukan.' } };
      }
      if (product.stock < reqItem.quantity) {
        return { error: true, status: 409, body: { error: 'Stok ' + product.name + ' tidak mencukupi. Tersedia: ' + product.stock + ' ' + product.unit + '.' } };
      }
      totalPrice += product.price * reqItem.quantity;
      items.push({
        id: i + 1,
        order_id: orderId,
        product_id: product.id,
        quantity: reqItem.quantity,
        price_at_order: product.price
      });
    }

    // Kurangi stok mock
    for (var k = 0; k < data.items.length; k++) {
      for (var m = 0; m < MOCK_PRODUCTS.length; m++) {
        if (MOCK_PRODUCTS[m].id === data.items[k].product_id) {
          MOCK_PRODUCTS[m].stock -= data.items[k].quantity;
        }
      }
    }

    var order = {
      id: orderId,
      status: 'pending',
      customer_name: data.customer_name,
      customer_phone: data.customer_phone,
      shipping_address: data.shipping_address,
      payment_method: data.payment_method,
      total_price: totalPrice,
      payment_url: 'mock-pay.html?order_id=' + orderId,
      paid_at: null,
      created_at: new Date().toISOString(),
      items: items
    };

    store.orders[orderId] = order;
    this._save(store);

    return {
      error: false,
      status: 201,
      body: { order_id: orderId, total_price: totalPrice, payment_url: order.payment_url }
    };
  },

  getOrder: function(id) {
    var store = this._getStore();
    var order = store.orders[id];
    if (!order) return null;
    var o = {};
    for (var k in order) {
      if (k !== 'items') o[k] = order[k];
    }
    return o;
  },

  getOrderItems: function(id) {
    var store = this._getStore();
    var order = store.orders[id];
    if (!order) return null;
    return order.items || [];
  },

  payOrder: function(id) {
    var store = this._getStore();
    var order = store.orders[id];
    if (order && order.status === 'pending') {
      order.status = 'paid';
      order.paid_at = new Date().toISOString();
      store.notifications.push({
        id: store.nextNotifId++,
        order_id: order.id,
        message: 'Pembayaran diterima untuk pesanan #' + order.id + ' (' + order.customer_name + ')',
        is_read: false,
        created_at: new Date().toISOString()
      });
      this._save(store);
    }
  },

  getAllOrders: function(statusFilter) {
    var store = this._getStore();
    var result = [];
    for (var key in store.orders) {
      var order = store.orders[key];
      if (!statusFilter || order.status === statusFilter) {
        var o = {};
        for (var k in order) {
          if (k !== 'items') o[k] = order[k];
        }
        result.push(o);
      }
    }
    result.sort(function(a, b) { return new Date(b.created_at) - new Date(a.created_at); });
    return result;
  },

  updateOrderStatus: function(id, newStatus) {
    var store = this._getStore();
    var order = store.orders[id];
    if (!order) return { error: true, status: 404, body: { error: 'Pesanan tidak ditemukan.' } };

    var allowed = {
      'paid': ['shipped', 'dibatalkan'],
      'shipped': ['selesai']
    };

    if (!allowed[order.status] || allowed[order.status].indexOf(newStatus) === -1) {
      return { error: true, status: 409, body: { error: 'Perubahan status tidak diizinkan.' } };
    }

    order.status = newStatus;

    if (newStatus === 'dibatalkan') {
      var items = order.items || [];
      for (var i = 0; i < items.length; i++) {
        for (var j = 0; j < MOCK_PRODUCTS.length; j++) {
          if (MOCK_PRODUCTS[j].id === items[i].product_id) {
            MOCK_PRODUCTS[j].stock += items[i].quantity;
          }
        }
      }
    }

    this._save(store);
    return { error: false, status: 200, body: {} };
  },

  getNotifications: function(unreadOnly) {
    var store = this._getStore();
    if (unreadOnly) {
      return store.notifications.filter(function(n) { return !n.is_read; });
    }
    return store.notifications.slice().sort(function(a, b) {
      return new Date(b.created_at) - new Date(a.created_at);
    });
  },

  markNotificationRead: function(id) {
    var store = this._getStore();
    for (var i = 0; i < store.notifications.length; i++) {
      if (store.notifications[i].id === id) {
        store.notifications[i].is_read = true;
        this._save(store);
        return true;
      }
    }
    return false;
  }
};

// HELPER NORMALISASI FIELD (Backend Go <-> Frontend)
// Menangani PascalCase / snake_case / sql.NullString / sql.NullTime

function _normalizeProduct(p) {
  if (!p) return null;
  var catId = p.category_id !== undefined ? p.category_id : p.CategoryId;
  if (catId && typeof catId === 'object' && 'Valid' in catId) {
    catId = catId.Valid ? catId.Int64 : null;
  }
  return {
    id: p.id !== undefined ? p.id : p.Id,
    name: p.name !== undefined ? p.name : p.Name,
    slug: p.slug !== undefined ? p.slug : p.Slug,
    description: (p.description !== undefined ? p.description : p.Description) || '',
    image_url: (p.image_url !== undefined ? p.image_url : p.ImageURL) || 'img/placeholder.svg',
    production_process: (p.production_process !== undefined ? p.production_process : p.ProductionProcess) || '',
    price: p.price !== undefined ? Number(p.price) : Number(p.Price || 0),
    stock: p.stock !== undefined ? Number(p.stock) : Number(p.Stock || 0),
    unit: (p.unit !== undefined ? p.unit : p.Unit) || 'kg',
    category_id: catId,
    created_at: p.created_at !== undefined ? p.created_at : p.CreatedAt
  };
}

function _normalizeCategory(c) {
  if (!c) return null;
  return {
    id: c.id !== undefined ? c.id : c.Id,
    name: c.name !== undefined ? c.name : c.Name
  };
}

function _normalizeOrder(o) {
  if (!o) return null;

  var getStr = function(val, defaultVal) {
    if (val === undefined || val === null) return defaultVal !== undefined ? defaultVal : '';
    if (typeof val === 'object' && 'Valid' in val) {
      return val.Valid ? val.String : (defaultVal !== undefined ? defaultVal : '');
    }
    return String(val);
  };

  var getTime = function(val) {
    if (!val) return null;
    if (typeof val === 'object' && 'Valid' in val) {
      return val.Valid ? val.Time : null;
    }
    return val;
  };

  var custName = o.customer_name !== undefined ? o.customer_name : o.CustomerName;
  var custPhone = o.customer_phone !== undefined ? o.customer_phone : o.CustomerPhone;
  var shipAddr = o.shipping_address !== undefined ? o.shipping_address : o.ShippingAddress;
  var payUrl = o.payment_url !== undefined ? o.payment_url : o.PaymentUrl;
  var paidAt = o.paid_at !== undefined ? o.paid_at : o.PaidAt;

  return {
    id: o.id !== undefined ? o.id : o.Id,
    status: o.status !== undefined ? o.status : o.Status,
    customer_name: getStr(custName, '-'),
    customer_phone: getStr(custPhone, '-'),
    shipping_address: getStr(shipAddr, '-'),
    payment_method: o.payment_method !== undefined ? o.payment_method : o.PaymentMethod,
    total_price: o.total_price !== undefined ? Number(o.total_price) : Number(o.TotalPrice || 0),
    payment_url: getStr(payUrl, null),
    paid_at: getTime(paidAt),
    created_at: o.created_at !== undefined ? o.created_at : o.CreatedAt
  };
}

function _normalizeOrderItem(it) {
  if (!it) return null;
  return {
    id: it.id !== undefined ? it.id : it.Id,
    order_id: it.order_id !== undefined ? it.order_id : it.OrderId,
    product_id: it.product_id !== undefined ? it.product_id : it.ProductId,
    quantity: it.quantity !== undefined ? Number(it.quantity) : Number(it.Quantity || 0),
    price_at_order: it.price_at_order !== undefined ? Number(it.price_at_order) : Number(it.PriceAtOrder || 0)
  };
}

function _normalizeNotification(n) {
  if (!n) return null;
  return {
    id: n.id !== undefined ? n.id : n.Id,
    order_id: n.order_id !== undefined ? n.order_id : n.OrderId,
    message: n.message !== undefined ? n.message : n.Message,
    is_read: n.is_read !== undefined ? n.is_read : (n.IsRead !== undefined ? n.IsRead : false),
    created_at: n.created_at !== undefined ? n.created_at : n.CreatedAt
  };
}

// API OBJECT – antarmuka tunggal untuk semua panggilan
var API = {

  /**
   * Helper fetch dengan penanganan error dan autentikasi JWT
   */
  _fetch: function(url, options) {
    options = options || {};
    options.headers = options.headers || {};
    if (options.body instanceof FormData) {
    delete options.headers['Content-Type'];
      } else {
        options.headers['Content-Type'] = 'application/json';
      }

    // Autentikasi JWT: Prioritaskan token staf (Kasir/Admin), fallback ke customer_token
    // Token pelanggan tidak akan menimpa token staf yang sedang aktif
    var authToken;
    try {
      authToken = sessionStorage.getItem('cashier_token') ||
                  sessionStorage.getItem('admin_token') ||
                  sessionStorage.getItem('customer_token');
    } catch(e) {}
    if (authToken && !options.headers['Authorization']) {
      options.headers['Authorization'] = 'Bearer ' + authToken;
    }

    return fetch(CONFIG.API_BASE + url, options)
      .then(function(res) {
        if (res.status === 204) return { _status: 204 };

        return res.json().catch(function() { return {}; }).then(function(body) {
          if (!res.ok) {
            // Jika token kedaluwarsa atau unauthorized, bersihkan sesi
            if (res.status === 401 || res.status === 403) {
              try {
                sessionStorage.removeItem('admin_token');
                sessionStorage.removeItem('admin_role');
                sessionStorage.removeItem('cashier_token');
                sessionStorage.removeItem('cashier_role');
                sessionStorage.removeItem('cashier_user');
                sessionStorage.removeItem('customer_token');
                sessionStorage.removeItem('customer_user');
              } catch(e) {}
            }
            var errMsg = (body && (body.error || body.message)) || 'Terjadi kesalahan sistem.';
            var err = new Error(errMsg);
            err.status = res.status;
            err.body = body || {};
            throw err;
          }
          if (body && typeof body === 'object') {
            body._status = res.status;
          }
          return body;
        });
      });
  },

  // AUTENTIKASI ADMIN (JWT)

  /**
   * Registrasi Pelanggan via POST /api/register
   * Request: { name, email, password, address? }
   * Response: { message, user }
   */
  register: function(data) {
    return this._fetch('/register', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  /**
   * Login Admin via POST /api/login
   * Request: { email, password }
   * Response: { message, token, user }
   */
  login: function(email, password) {
    if (CONFIG.USE_MOCK) {
      return new Promise(function(resolve, reject) {
        setTimeout(function() {
          if (!email || !password) {
            var err = new Error('Email dan password wajib diisi.');
            err.status = 400;
            err.body = { error: 'Email dan password wajib diisi.' };
            return reject(err);
          }
          resolve({
            message: 'Login berhasil (Mock)',
            token: 'mock-jwt-token-admin-' + Date.now(),
            user: { id: 1, name: 'Admin Mock', email: email, role: 'admin' }
          });
        }, 300);
      });
    }

    return this._fetch('/login', {
      method: 'POST',
      body: JSON.stringify({ email: email, password: password })
    });
  },

  //PRODUK
  uploadProductImage: function(file) {
    var formData = new FormData();
    formData.append('image', file);

    return this._fetch('/admin/products/upload-image', {
        method: 'POST',
        body: formData
      });
    },
  getProducts: function(params) {
    if (CONFIG.USE_MOCK) {
      return new Promise(function(resolve) {
        setTimeout(function() {
          var results = MOCK_PRODUCTS.slice();
          if (params && params.q) {
            var q = params.q.toLowerCase();
            results = results.filter(function(p) {
              return p.name.toLowerCase().indexOf(q) !== -1 ||
                     p.description.toLowerCase().indexOf(q) !== -1;
            });
          }
          if (params && params.category_id) {
            var catId = parseInt(params.category_id);
            results = results.filter(function(p) { return p.category_id === catId; });
          }
          var offset = (params && params.offset) ? parseInt(params.offset) : 0;
          var limit = (params && params.limit) ? parseInt(params.limit) : 20;
          resolve(results.slice(offset, offset + limit).map(_normalizeProduct));
        }, 300);
      });
    }

    var qs = [];
    if (params) {
      if (params.q) qs.push('q=' + encodeURIComponent(params.q));
      if (params.category_id) qs.push('category_id=' + encodeURIComponent(params.category_id));
      if (params.limit) qs.push('limit=' + encodeURIComponent(params.limit));
      if (params.offset) qs.push('offset=' + encodeURIComponent(params.offset));
    }
    var url = '/products' + (qs.length ? '?' + qs.join('&') : '');
    return this._fetch(url).then(function(data) {
      if (!Array.isArray(data)) return [];
      return data.map(_normalizeProduct);
    });
  },

  getProduct: function(slug) {
    if (CONFIG.USE_MOCK) {
      return new Promise(function(resolve, reject) {
        setTimeout(function() {
          var product = null;
          for (var i = 0; i < MOCK_PRODUCTS.length; i++) {
            if (MOCK_PRODUCTS[i].slug === slug) { product = MOCK_PRODUCTS[i]; break; }
          }
          if (product) {
            resolve(_normalizeProduct(product));
          } else {
            var err = new Error('Produk tidak ditemukan.');
            err.status = 404;
            err.body = { error: 'Produk tidak ditemukan.' };
            reject(err);
          }
        }, 200);
      });
    }

    return this._fetch('/products/' + encodeURIComponent(slug)).then(function(data) {
      return _normalizeProduct(data);
    });
  },

  getCategories: function() {
    if (CONFIG.USE_MOCK) {
      return new Promise(function(resolve) {
        setTimeout(function() {
          resolve(MOCK_CATEGORIES.map(_normalizeCategory));
        }, 100);
      });
    }

    return this._fetch('/categories').then(function(data) {
      if (!Array.isArray(data)) return [];
      return data.map(_normalizeCategory);
    });
  },

  //PESANAN

  createOrder: function(data) {
    if (CONFIG.USE_MOCK) {
      return new Promise(function(resolve, reject) {
        setTimeout(function() {
          if (!data.customer_name || !data.customer_name.trim()) {
            var err = new Error('Nama pelanggan wajib diisi.');
            err.status = 400;
            err.body = { error: 'Nama pelanggan wajib diisi.' };
            return reject(err);
          }
          if (!data.customer_phone || !/^\d{9,15}$/.test(data.customer_phone)) {
            var err2 = new Error('Nomor HP tidak valid (9-15 digit).');
            err2.status = 400;
            err2.body = { error: 'Nomor HP tidak valid (9-15 digit).' };
            return reject(err2);
          }
          if (!data.shipping_address || !data.shipping_address.trim()) {
            var err3 = new Error('Alamat pengiriman wajib diisi.');
            err3.status = 400;
            err3.body = { error: 'Alamat pengiriman wajib diisi.' };
            return reject(err3);
          }

          var result = MockStore.createOrder(data);
          if (result.error) {
            var err4 = new Error(result.body.error);
            err4.status = result.status;
            err4.body = result.body;
            reject(err4);
          } else {
            resolve(result.body);
          }
        }, 500);
      });
    }


return this._fetch('/customer/orders', {
    method: 'POST',
    body: JSON.stringify(data)
  }).then(function(res) {
    return {
        order_id: res.order_id !== undefined ? res.order_id : res.OrderId,
        total_price: res.total_price !== undefined ? res.total_price : res.TotalPrice,
        payment_url: res.payment_url !== undefined ? res.payment_url : res.PaymentURL
    };
  });
},

  getOrder: function(id) {
    if (CONFIG.USE_MOCK) {
      return new Promise(function(resolve, reject) {
        setTimeout(function() {
          var order = MockStore.getOrder(id);
          if (order) {
            resolve(_normalizeOrder(order));
          } else {
            var err = new Error('Pesanan tidak ditemukan.');
            err.status = 404;
            err.body = { error: 'Pesanan tidak ditemukan.' };
            reject(err);
          }
        }, 200);
      });
    }

    return this._fetch('/orders/' + encodeURIComponent(id)).then(function(data) {
      return _normalizeOrder(data);
    });
  },

  getOrderItems: function(id) {
    if (CONFIG.USE_MOCK) {
      return new Promise(function(resolve, reject) {
        setTimeout(function() {
          var items = MockStore.getOrderItems(id);
          if (items) {
            resolve(items.map(_normalizeOrderItem));
          } else {
            var err = new Error('Pesanan tidak ditemukan.');
            err.status = 404;
            err.body = { error: 'Pesanan tidak ditemukan.' };
            reject(err);
          }
        }, 200);
      });
    }

    return this._fetch('/orders/' + encodeURIComponent(id) + '/items').then(function(data) {
      if (!Array.isArray(data)) return [];
      return data.map(_normalizeOrderItem);
    });
  },

  /**
   * Ambil daftar pesanan milik pelanggan yang sedang login via GET /api/customer/orders/my
   * Membutuhkan JWT pelanggan dengan role customer.
   */
  getMyOrders: function() {
    var headers = {};
    try {
      var customerToken = sessionStorage.getItem('customer_token');
      if (customerToken) {
        headers['Authorization'] = 'Bearer ' + customerToken;
      }
    } catch (e) {}

    return this._fetch('/customer/orders/my', {
      method: 'GET',
      headers: headers
    }).then(function(data) {
      if (!Array.isArray(data)) return [];
      return data.map(_normalizeOrder);
    });
  },

  /**
   * Konfirmasi pesanan telah diterima oleh pelanggan via POST /api/customer/orders/{id}/confirm-received
   * Membutuhkan JWT pelanggan dengan role customer.
   */
  confirmOrderReceived: function(id) {
    var headers = {};
    try {
      var customerToken = sessionStorage.getItem('customer_token');
      if (customerToken) {
        headers['Authorization'] = 'Bearer ' + customerToken;
      }
    } catch (e) {}

    return this._fetch('/customer/orders/' + encodeURIComponent(id) + '/confirm-received', {
      method: 'POST',
      headers: headers
    });
  },

  // ADMIN (Wajib JWT)

  getAdminOrders: function(status) {
    if (CONFIG.USE_MOCK) {
      return new Promise(function(resolve) {
        setTimeout(function() {
          resolve(MockStore.getAllOrders(status || null).map(_normalizeOrder));
        }, 200);
      });
    }

    var url = '/admin/orders';
    if (status) url += '?status=' + encodeURIComponent(status);
    return this._fetch(url).then(function(data) {
      if (!Array.isArray(data)) return [];
      return data.map(_normalizeOrder);
    });
  },

  /**
   * Update status pesanan via PUT /api/admin/orders/{id}/status (sesuai route.go)
   */
updateOrderStatus: function(id, status) {
    if (CONFIG.USE_MOCK) {
        return new Promise(function(resolve, reject) {
            setTimeout(function() {
                var result = MockStore.updateOrderStatus(id, status);

                if (result.error) {
                    var err = new Error(result.body.error);
                    err.status = result.status;
                    err.body = result.body;
                    reject(err);
                } else {
                    resolve(result.body);
                }
            }, 300);
        });
    }

    return this._fetch('/admin/orders/' + encodeURIComponent(id) + '/status', {
        method: 'PUT',
        body: JSON.stringify({ status: status })
    });
},

  getNotifications: function(unreadOnly) {
    if (CONFIG.USE_MOCK) {
      return new Promise(function(resolve) {
        setTimeout(function() {
          resolve(MockStore.getNotifications(unreadOnly).map(_normalizeNotification));
        }, 150);
      });
    }

    var url = '/admin/notifications';
    if (unreadOnly) url += '?unread=true';
    return this._fetch(url).then(function(data) {
      if (!Array.isArray(data)) return [];
      return data.map(_normalizeNotification);
    });
  },

  /**
   * Tandai notifikasi dibaca via PUT /api/admin/notifications/{id}/read (sesuai route.go)
   */
  markNotificationRead: function(id) {
    if (CONFIG.USE_MOCK) {
      return new Promise(function(resolve) {
        setTimeout(function() {
          MockStore.markNotificationRead(id);
          resolve({ _status: 204 });
        }, 100);
      });
    }

    return this._fetch('/admin/notifications/' + encodeURIComponent(id) + '/read', {
      method: 'PUT'
    });
  },

  /**
   * Tambah Produk Baru via POST /api/admin/products
   * Request: { name, slug, description, image_url, production_process, price, stock, category_id, unit }
   */
  createProduct: function(data) {
    if (CONFIG.USE_MOCK) {
      return new Promise(function(resolve, reject) {
        setTimeout(function() {
          if (!data.name || !data.name.trim()) {
            var err = new Error('Nama produk wajib diisi.');
            err.status = 400;
            return reject(err);
          }
          var newId = MOCK_PRODUCTS.length > 0 ? (Math.max.apply(null, MOCK_PRODUCTS.map(function(p){ return p.id; })) + 1) : 1;
          var newProd = {
            id: newId,
            name: data.name,
            slug: data.slug || data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
            description: data.description || '',
            image_url: data.image_url || 'img/placeholder.svg',
            production_process: data.production_process || '',
            price: parseFloat(data.price) || 0,
            stock: parseFloat(data.stock) || 0,
            category_id: data.category_id ? parseInt(data.category_id, 10) : null,
            unit: data.unit || 'kg',
            created_at: new Date().toISOString()
          };
          MOCK_PRODUCTS.push(newProd);
          resolve({ message: 'produk berhasil ditambahkan', product_id: newId });
        }, 200);
      });
    }

    return this._fetch('/admin/products', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  /**
   * Perbarui Produk via PUT /api/admin/products/{id}
   */
  updateProduct: function(id, data) {
    if (CONFIG.USE_MOCK) {
      return new Promise(function(resolve, reject) {
        setTimeout(function() {
          var numId = parseInt(id, 10);
          var idx = -1;
          for (var i = 0; i < MOCK_PRODUCTS.length; i++) {
            if (MOCK_PRODUCTS[i].id === numId) { idx = i; break; }
          }
          if (idx === -1) {
            var err = new Error('Produk tidak ditemukan.');
            err.status = 404;
            return reject(err);
          }
          MOCK_PRODUCTS[idx].name = data.name !== undefined ? data.name : MOCK_PRODUCTS[idx].name;
          MOCK_PRODUCTS[idx].description = data.description !== undefined ? data.description : MOCK_PRODUCTS[idx].description;
          MOCK_PRODUCTS[idx].image_url = data.image_url !== undefined ? data.image_url : MOCK_PRODUCTS[idx].image_url;
          MOCK_PRODUCTS[idx].production_process = data.production_process !== undefined ? data.production_process : MOCK_PRODUCTS[idx].production_process;
          MOCK_PRODUCTS[idx].price = data.price !== undefined ? parseFloat(data.price) : MOCK_PRODUCTS[idx].price;
          MOCK_PRODUCTS[idx].stock = data.stock !== undefined ? parseFloat(data.stock) : MOCK_PRODUCTS[idx].stock;
          MOCK_PRODUCTS[idx].category_id = data.category_id !== undefined ? (data.category_id ? parseInt(data.category_id, 10) : null) : MOCK_PRODUCTS[idx].category_id;
          MOCK_PRODUCTS[idx].unit = data.unit !== undefined ? data.unit : MOCK_PRODUCTS[idx].unit;
          resolve({ message: 'produk berhasil diperbarui' });
        }, 200);
      });
    }

    return this._fetch('/admin/products/' + encodeURIComponent(id), {
       method: 'PATCH',
       body: JSON.stringify(data)
    });
  },

  /**
   * Hapus Produk via DELETE /api/admin/products/{id}
   */
  deleteProduct: function(id) {
    if (CONFIG.USE_MOCK) {
      return new Promise(function(resolve, reject) {
        setTimeout(function() {
          var numId = parseInt(id, 10);
          var prevLen = MOCK_PRODUCTS.length;
          MOCK_PRODUCTS = MOCK_PRODUCTS.filter(function(p) { return p.id !== numId; });
          if (MOCK_PRODUCTS.length === prevLen) {
            var err = new Error('Produk tidak ditemukan.');
            err.status = 404;
            return reject(err);
          }
          resolve({ _status: 204 });
        }, 200);
      });
    }

    return this._fetch('/admin/products/' + encodeURIComponent(id), {
      method: 'DELETE'
    });
  },

  /**
   * Perbarui Stok via PUT /api/admin/products/{id}/stock
   */
  updateProductStock: function(id, stock) {
    if (CONFIG.USE_MOCK) {
      return this.updateProduct(id, { stock: stock });
    }

    return this._fetch('/admin/products/' + encodeURIComponent(id) + '/stock', {
      method: 'PUT',
      body: JSON.stringify({ stock: parseFloat(stock) })
    });
  },

  //KASIR / POS

  /**
   * Proses transaksi kasir via POST /api/cashier/transactions
   * Request: { customer_name, customer_phone, amount_paid, items: [{ product_id, quantity }] }
   * Response: { order_id, total_price, amount_paid, change_amount }
   */
  createPOSTransaction: function(data) {
    if (CONFIG.USE_MOCK) {
      return new Promise(function(resolve, reject) {
        setTimeout(function() {
          if (!data.items || data.items.length === 0) {
            var err = new Error('Pesanan harus berisi minimal satu produk');
            err.status = 400;
            return reject(err);
          }
          var total = 0;
          for (var i = 0; i < data.items.length; i++) {
            var it = data.items[i];
            var prod = null;
            for (var k = 0; k < MOCK_PRODUCTS.length; k++) {
              if (MOCK_PRODUCTS[k].id === it.product_id) { prod = MOCK_PRODUCTS[k]; break; }
            }
            if (!prod) {
              var err404 = new Error('Produk tidak ditemukan');
              err404.status = 404;
              return reject(err404);
            }
            if (prod.stock < it.quantity) {
              var err409 = new Error('Stok tidak mencukupi: ' + prod.name);
              err409.status = 409;
              return reject(err409);
            }
            total += prod.price * it.quantity;
          }
          if (data.amount_paid < total) {
            var errPay = new Error('Uang pembayaran kurang');
            errPay.status = 400;
            return reject(errPay);
          }
          for (var j = 0; j < data.items.length; j++) {
            var item = data.items[j];
            for (var m = 0; m < MOCK_PRODUCTS.length; m++) {
              if (MOCK_PRODUCTS[m].id === item.product_id) {
                MOCK_PRODUCTS[m].stock -= item.quantity;
              }
            }
          }
          resolve({
            order_id: 2001 + Math.floor(Math.random() * 1000),
            total_price: total,
            amount_paid: data.amount_paid,
            change_amount: data.amount_paid - total
          });
        }, 300);
      });
    }

    return this._fetch('/cashier/transactions', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }
};
