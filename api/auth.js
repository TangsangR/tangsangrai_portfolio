/**
 * POST /api/auth
 * Verifies the dashboard password (server-side).
 * Env: DASHBOARD_PASSWORD
 */
module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed." });
  }

  const expected = process.env.DASHBOARD_PASSWORD;
  if (!expected) {
    return res.status(500).json({ error: "DASHBOARD_PASSWORD is not configured on the server." });
  }

  const body = readBody(req);
  const password = typeof body.password === "string" ? body.password : "";

  if (!password || password !== expected) {
    return res.status(401).json({ error: "Incorrect password." });
  }

  return res.status(200).json({ ok: true });
};

function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  return {};
}
