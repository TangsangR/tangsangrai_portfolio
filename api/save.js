/**
 * POST /api/save
 * Validates the dashboard password, then commits content to data.json in GitHub.
 *
 * Required env vars (set in Vercel):
 *   DASHBOARD_PASSWORD - password for the dashboard
 *   GITHUB_TOKEN       - fine-grained PAT with Contents: Read & write for the repo
 *
 * Optional env vars:
 *   GITHUB_REPO        - "owner/repo" default (can also be passed in request)
 *
 * Request body:
 *   { password, owner, repo, branch, path, content, message }
 */
module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed." });
  }

  const expected = process.env.DASHBOARD_PASSWORD;
  if (!expected) {
    return res.status(500).json({ error: "DASHBOARD_PASSWORD is not configured on the server." });
  }

  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    return res.status(500).json({ error: "GITHUB_TOKEN is not configured on the server." });
  }

  const body = readBody(req);
  const password = typeof body.password === "string" ? body.password : "";
  if (!password || password !== expected) {
    return res.status(401).json({ error: "Incorrect password." });
  }

  const repoEnv = String(process.env.GITHUB_REPO || "").trim();
  const owner = sanitizeSegment(body.owner) || repoEnv.split("/")[0] || "TangsangR";
  const repo = sanitizeSegment(body.repo) || repoEnv.split("/")[1] || "tangsangrai_portfolio";
  const branch = sanitizeBranch(body.branch) || "main";
  const path = sanitizePath(body.path) || "data.json";
  const message = typeof body.message === "string" && body.message.trim()
    ? body.message.trim().slice(0, 200)
    : "chore: update portfolio content";

  const content = body.content;
  if (!content || typeof content !== "object" || Array.isArray(content)) {
    return res.status(400).json({ error: "Invalid content payload." });
  }

  // Basic shape validation
  const normalized = normalizeContent(content);
  const json = JSON.stringify(normalized, null, 2) + "\n";
  const encoded = Buffer.from(json, "utf8").toString("base64");

  const apiBase = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodePath(path)}`;
  const headers = {
    "Authorization": `Bearer ${token}`,
    "Accept": "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "portfolio-dashboard"
  };

  try {
    // Get current file SHA (needed to update existing file)
    let sha;
    const getRes = await fetch(`${apiBase}?ref=${encodeURIComponent(branch)}`, { headers });
    if (getRes.ok) {
      const existing = await getRes.json();
      sha = existing.sha;
      // No-op guard: skip commit if content is identical
      if (existing.content && existing.content.replace(/\n/g, "") === encoded.replace(/\n/g, "")) {
        return res.status(200).json({ ok: true, unchanged: true, message: "No changes to publish." });
      }
    } else if (getRes.status !== 404) {
      const err = await getRes.json().catch(() => ({}));
      return res.status(getRes.status).json({ error: err.message || "Failed to read current file from GitHub." });
    }

    const putRes = await fetch(apiBase, {
      method: "PUT",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({
        message,
        content: encoded,
        branch,
        ...(sha ? { sha } : {})
      })
    });

    const data = await putRes.json().catch(() => ({}));
    if (!putRes.ok) {
      return res.status(putRes.status).json({ error: data.message || "GitHub commit failed." });
    }

    return res.status(200).json({
      ok: true,
      commit: data.commit && data.commit.sha ? data.commit.sha : null,
      path
    });
  } catch (err) {
    return res.status(500).json({ error: "Server error while publishing: " + String(err.message || err) });
  }
};

function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  return {};
}

function sanitizeSegment(v) {
  const s = String(v || "").trim();
  return /^[A-Za-z0-9._-]+$/.test(s) ? s : "";
}
function sanitizeBranch(v) {
  const s = String(v || "").trim();
  return /^[A-Za-z0-9._\/-]+$/.test(s) ? s : "";
}
function sanitizePath(v) {
  const s = String(v || "").trim().replace(/^\/+/, "");
  if (!s || s.includes("..")) return "";
  return /^[A-Za-z0-9._\/-]+$/.test(s) ? s : "";
}
function encodePath(path) {
  return path.split("/").map(encodeURIComponent).join("/");
}

function asString(v, max = 500) {
  return String(v ?? "").trim().slice(0, max);
}
function asUrl(v) {
  const s = asString(v, 500);
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return s;
  if (/^mailto:/i.test(s)) return s;
  // allow local relative paths (images/files in repo)
  if (/^[A-Za-z0-9._\-\/]+$/.test(s)) return s;
  return "";
}

function normalizeContent(input) {
  const profileIn = input.profile && typeof input.profile === "object" ? input.profile : {};
  const socialsIn = profileIn.socials && typeof profileIn.socials === "object" ? profileIn.socials : {};

  const skills = Array.isArray(input.skills) ? input.skills.slice(0, 100).map((s) => ({
    name: asString(s?.name, 60),
    icon: asString(s?.icon, 200)
  })).filter((s) => s.name || s.icon) : [];

  const education = Array.isArray(input.education) ? input.education.slice(0, 100).map((e) => ({
    title: asString(e?.title, 120),
    place: asString(e?.place, 120),
    period: asString(e?.period, 60),
    description: asString(e?.description, 1000)
  })).filter((e) => e.title || e.place || e.period || e.description) : [];

  const projects = Array.isArray(input.projects) ? input.projects.slice(0, 100).map((p) => ({
    title: asString(p?.title, 120),
    description: asString(p?.description, 1000),
    image: asUrl(p?.image),
    link: asUrl(p?.link),
    tags: Array.isArray(p?.tags) ? p.tags.map((t) => asString(t, 30)).filter(Boolean).slice(0, 12) : []
  })).filter((p) => p.title || p.description || p.link) : [];

  return {
    profile: {
      name: asString(profileIn.name, 80) || "Tangsang Rai",
      tagline: asString(profileIn.tagline, 80) || "Developer",
      bio: asString(profileIn.bio, 1000),
      avatar: asUrl(profileIn.avatar) || "img1.jpg",
      email: asString(profileIn.email, 120),
      socials: {
        github: asUrl(socialsIn.github),
        telegram: asUrl(socialsIn.telegram),
        instagram: asUrl(socialsIn.instagram),
        linkedin: asUrl(socialsIn.linkedin)
      }
    },
    skills,
    education,
    projects
  };
}
