const { kv } = require('@vercel/kv');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });
  const code = String((req.body || {}).code || '');
  if (!/^\d{6}$/.test(code)) return res.status(400).json({ error: 'invalid_code' });
  const key = `facebook10:pair:${code}`;
  const value = await kv.get(key);
  if (!value) return res.status(404).json({ error: 'expired' });
  await kv.set(key, { nonce: value.nonce, paired: true }, { ex: 300 });
  return res.status(200).json({ paired: true, note: 'No Facebook cookie or password was accepted.' });
};
