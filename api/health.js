const { neon } = require('@neondatabase/serverless');

module.exports = async function handler(req, res, env = process.env) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ ok: false });
  }

  try {
    const sql = neon(env.DATABASE_URL);
    await sql`SELECT 1`;
    return res.status(200).json({ ok: true });
  } catch {
    return res.status(503).json({ ok: false });
  }
};
