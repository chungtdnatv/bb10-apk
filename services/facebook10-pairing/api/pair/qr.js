const QRCode = require('qrcode');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET' || !/^\d{6}$/.test(String(req.query.code || '')))
    return res.status(400).send('invalid_code');
  const base = `${req.headers['x-forwarded-proto'] || 'https'}://${req.headers.host}`;
  const svg = await QRCode.toString(`${base}/pair?code=${req.query.code}`, { type: 'svg', margin: 2 });
  res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).send(svg);
};
