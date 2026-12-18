const { kv } = require('@vercel/kv');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'method_not_allowed' });
  const code = String(req.query.code || '');
  if (!/^\d{6}$/.test(code)) return res.status(400).json({ error: 'invalid_code' });
  const value = await kv.get(`facebook10:pair:${code}`);
  if (!value) return res.status(404).json({ error: 'expired' });
  return res.status(200).json({ paired: value.paired === true, expiresIn: 300 });
};
