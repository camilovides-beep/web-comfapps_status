// Proxy de `ng serve`: reenvía /api a la API, igual que nginx en producción.
// Por defecto http://localhost:3000; para otra API: BACKEND_URL=http://otro-host:3000 npm start
const target = (process.env.BACKEND_URL || 'http://localhost:3000').replace(/\/+$/, '');

export default {
  '/api': {
    target,
    secure: true,
    changeOrigin: true,
  },
};
