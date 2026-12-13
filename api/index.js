let cachedHandler = null;
let bootError = null;

function getHandler() {
  if (cachedHandler || bootError) return cachedHandler;
  try {
    const mod = require('../backend/dist/src/index.js');
    cachedHandler = mod.default || mod;
  } catch (err) {
    bootError = err;
    console.error('Backend boot error:', err);
  }
  return cachedHandler;
}

module.exports = (req, res) => {
  const app = getHandler();
  if (!app) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        error: {
          code: 'BOOT_FAILED',
          message: bootError instanceof Error ? bootError.message : String(bootError),
        },
      })
    );
    return;
  }
  return app(req, res);
};
