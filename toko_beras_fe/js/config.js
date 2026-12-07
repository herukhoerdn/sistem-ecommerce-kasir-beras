// Konfigurasi Toko Beras
// Deteksi otomatis port: jika dibuka melalui VS Code Live Server (port 5500, dll),
// arahkan pemanggilan API ke backend Go di port 8080.
// Jika dibuka langsung dari server Go (port 8080), gunakan relative path '/api'.
// const isDevLiveServer = typeof window !== 'undefined' && window.location.port && window.location.port !== '8080';
// const BACKEND_ORIGIN = (typeof window !== 'undefined' && window.location.hostname === '127.0.0.1')
//   ? 'http://127.0.0.1:8080'
//   : 'http://localhost:8080';

// const CONFIG = {
//   API_BASE: isDevLiveServer ? (BACKEND_ORIGIN + '/api') : '/api',
//   USE_MOCK: false,              // Terhubung ke backend Go & PostgreSQL
//   POLLING_INTERVAL: 5000,       // polling status pesanan (ms)
//   ADMIN_POLLING_INTERVAL: 10000, // polling notifikasi admin (ms)
//   MAX_SAVED_ORDERS: 20,
//   STORE_NAME: 'Toko Beras Ummi Hj.LILIS'
// };

// Konfigurasi Toko Beras

// Konfigurasi Toko Beras
const isDevLiveServer =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' ||
   window.location.hostname === '127.0.0.1') &&
  window.location.port !== '8080';

const BACKEND_ORIGIN =
  window.location.hostname === '127.0.0.1'
    ? 'http://127.0.0.1:8080'
    : 'http://localhost:8080';

const CONFIG = {
  API_BASE: isDevLiveServer
    ? BACKEND_ORIGIN + '/api'
    : '/api',

  USE_MOCK: false,
  POLLING_INTERVAL: 5000,
  ADMIN_POLLING_INTERVAL: 10000,
  MAX_SAVED_ORDERS: 20,
  STORE_NAME: 'Toko Beras Ummi Hj.LILIS'
};

