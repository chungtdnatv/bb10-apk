const { kv } = require('@vercel/kv');
const crypto = require('crypto');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });
  const code = crypto.randomInt(100000, 1000000).toString();
  const nonce = crypto.randomBytes(18).toString('base64url');
  await kv.set(`facebook10:pair:${code}`, { nonce, paired: false }, { ex: 300 });
  const base = `${req.headers['x-forwarded-proto'] || 'https'}://${req.headers.host}`;
  return res.status(200).json({ code, pairUrl: `${base}/pair?code=${code}`, expiresIn: 300 });
};
