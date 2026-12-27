/**
 * Dashboard logic
 * - Password gate (verified server-side via /api/auth on Vercel)
 * - Loads/saves portfolio content locally for editing
 * - Publishes data.json to GitHub via /api/save (Vercel serverless function)
 *
 * Notes:
 * - The dashboard password is NEVER stored in this repo.
 * - The GitHub token is NEVER stored in this repo.
 * - Both are provided as Vercel environment variables.
 */
(() => {
  "use strict";

  const DATA_URL = "data.json";
  const AUTH_URL = "/api/auth";
  const SAVE_URL = "/api/save";
  const SESSION_KEY = "portfolio_dash_auth";
  const CONFIG_KEY = "portfolio_dash_config";

  const DEFAULT_CONFIG = {
    owner: "TangsangR",
    repo: "tangsangrai_portfolio",
    branch: "main",
    path: "data.json"
  };

  const DEFAULT_DATA = {
    profile: {
      name: "Tangsang Rai",
      tagline: "Developer",
      bio: "",
      avatar: "assets/images/profile/img1.jpg",
      email: "",
      socials: { github: "", linkedin: "", instagram: "", telegram: "" }
    },
    skills: [],
    education: [],
    projects: []
  };

  /* ---------- utils ---------- */
  const $ = (id) => document.getElementById(id);
  const clone = (obj) => JSON.parse(JSON.stringify(obj));

  let state = clone(DEFAULT_DATA);
  let password = ""; // kept only in memory for this tab session

  function escapeHTML(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function uid() {
    return "id_" + Math.random().toString(36).slice(2, 10);
  }

  function showStatus(message, type = "info") {
    const el = $("dash-status");
    if (!el) return;
    el.textContent = message;
    el.className = `dash-status-bar show ${type}`;
    clearTimeout(showStatus._t);
    if (type !== "error") {
      showStatus._t = setTimeout(() => {
        el.className = "dash-status-bar";
        el.textContent = "";
      }, 4000);
    }
  }

  function setLoginStatus(message, type = "") {
    const el = $("login-status");
    if (!el) return;
    el.textContent = message;
    el.className = "form-status " + type;
  }

  function normalizeData(data) {
    const d = data && typeof data === "object" ? data : {};
    const profile = { ...DEFAULT_DATA.profile, ...(d.profile || {}) };
    profile.socials = { ...DEFAULT_DATA.profile.socials, ...((d.profile && d.profile.socials) || {}) };
    return {
      profile,
      skills: Array.isArray(d.skills) ? d.skills.map(normalizeSkill) : [],
      education: Array.isArray(d.education) ? d.education.map(normalizeEducation) : [],
      projects: Array.isArray(d.projects) ? d.projects.map(normalizeProject) : []
    };
  }

  function normalizeSkill(s) {
    return { id: s?.id || uid(), name: s?.name || "", icon: s?.icon || "" };
  }
  function normalizeProject(p) {
    const tags = Array.isArray(p?.tags)
      ? p.tags
      : String(p?.tags || "").split(",").map((t) => t.trim()).filter(Boolean);
    return {
      id: p?.id || uid(),
      title: p?.title || "",
      description: p?.description || "",
      image: p?.image || "",
      link: p?.link || "",
      tags
    };
  }
  function normalizeEducation(e) {
    return {
      id: e?.id || uid(),
      title: e?.title || "",
      place: e?.place || "",
      period: e?.period || "",
      description: e?.description || ""
    };
  }

  function loadConfig() {
    try {
      const raw = localStorage.getItem(CONFIG_KEY);
      if (!raw) return { ...DEFAULT_CONFIG };
      return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
    } catch {
      return { ...DEFAULT_CONFIG };
    }
  }
  function saveConfig(cfg) {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg));
  }
  function getConfig() {
    return {
      owner: $("cfg-owner").value.trim() || DEFAULT_CONFIG.owner,
      repo: $("cfg-repo").value.trim() || DEFAULT_CONFIG.repo,
      branch: $("cfg-branch").value.trim() || DEFAULT_CONFIG.branch,
      path: $("cfg-path").value.trim() || DEFAULT_CONFIG.path
    };
  }
  function setConfigForm(cfg) {
    $("cfg-owner").value = cfg.owner || "";
    $("cfg-repo").value = cfg.repo || "";
    $("cfg-branch").value = cfg.branch || "";
    $("cfg-path").value = cfg.path || "";
  }

  /* ---------- auth ---------- */
  function isAuthed() {
    return sessionStorage.getItem(SESSION_KEY) === "1";
  }
  function setAuthed(v) {
    if (v) sessionStorage.setItem(SESSION_KEY, "1");
    else sessionStorage.removeItem(SESSION_KEY);
  }

  async function verifyPassword(pw) {
    // On Vercel, /api/auth verifies against DASHBOARD_PASSWORD env var.
    // For local/file preview (no API), we allow a local-only fallback so you can test the UI:
    // set localStorage key PORTFOLIO_DASH_LOCAL_PW to your desired password.
    const isLocal = location.hostname === "localhost" || location.hostname === "127.0.0.1" || location.protocol === "file:";

    if (isLocal) {
      const localPw = localStorage.getItem("PORTFOLIO_DASH_LOCAL_PW");
      if (localPw) return pw === localPw;
      // No local pw set: allow entry for UI testing, but publishing will fail without the API.
      return pw.length > 0;
    }

    const res = await fetch(AUTH_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: pw })
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || "Authentication failed.");
    }
    return true;
  }

  async function handleLogin(e) {
    e.preventDefault();
    const pw = $("login-password").value;
    if (!pw) {
      setLoginStatus("Please enter your password.", "error");
      return;
    }
    const btn = $("login-btn");
    btn.disabled = true;
    btn.innerHTML = '<span>Checking...</span><i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i>';
    setLoginStatus("", "");
    try {
      const ok = await verifyPassword(pw);
      if (!ok) {
        setLoginStatus("Incorrect password.", "error");
        return;
      }
      password = pw;
      setAuthed(true);
      $("login-password").value = "";
      await enterDashboard();
    } catch (err) {
      // If the API isn't deployed yet (404) give a helpful message.
      const msg = String(err.message || err);
      if (msg.toLowerCase().includes("not found") || msg.includes("404")) {
        setLoginStatus("Auth API not found. Deploy to Vercel (with DASHBOARD_PASSWORD set) or test locally.", "error");
      } else {
        setLoginStatus(msg, "error");
      }
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<span>Unlock Dashboard</span><i class="fa-solid fa-arrow-right" aria-hidden="true"></i>';
    }
  }

  function logout() {
    password = "";
    setAuthed(false);
    $("dash-app").classList.add("hidden");
    $("auth-gate").classList.remove("hidden");
    setLoginStatus("Logged out.", "");
  }

  async function enterDashboard() {
    $("auth-gate").classList.add("hidden");
    $("dash-app").classList.remove("hidden");
    setConfigForm(loadConfig());
    await loadData();
    renderAll();
    bindAutoSaveConfig();
    showStatus("Loaded. Edit your content and hit “Publish changes” to go live.", "info");
  }

  /* ---------- data load ---------- */
  async function loadData() {
    try {
      const res = await fetch(DATA_URL, { cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      state = normalizeData(data);
    } catch (err) {
      console.warn("Could not load data.json:", err);
      // Keep defaults but don't wipe an in-progress session state.
      if (!state) state = normalizeData(DEFAULT_DATA);
      showStatus("Could not load data.json (using defaults). If you're on Vercel, make sure data.json exists in the repo.", "error");
    }
  }

  /* ---------- render ---------- */
  function renderAll() {
    renderProfileForm();
    renderSkills();
    renderProjects();
    renderEducation();
  }

  function renderProfileForm() {
    const p = state.profile;
    $("profile-name").value = p.name || "";
    $("profile-tagline").value = p.tagline || "";
    $("profile-bio").value = p.bio || "";
    $("profile-avatar").value = p.avatar || "";
    $("profile-email").value = p.email || "";
    $("social-github").value = p.socials.github || "";
    $("social-linkedin").value = p.socials.linkedin || "";
    $("social-instagram").value = p.socials.instagram || "";
    $("social-telegram").value = p.socials.telegram || "";
  }

  function readProfileForm() {
    state.profile.name = $("profile-name").value.trim();
    state.profile.tagline = $("profile-tagline").value.trim();
    state.profile.bio = $("profile-bio").value.trim();
    state.profile.avatar = $("profile-avatar").value.trim();
    state.profile.email = $("profile-email").value.trim();
    state.profile.socials.github = $("social-github").value.trim();
    state.profile.socials.linkedin = $("social-linkedin").value.trim();
    state.profile.socials.instagram = $("social-instagram").value.trim();
    state.profile.socials.telegram = $("social-telegram").value.trim();
  }

  /* ---- skills ---- */
  function renderSkills() {
    const list = $("skills-list");
    if (!state.skills.length) {
      list.innerHTML = `<div class="empty-list">No skills yet. Add your first skill.</div>`;
      return;
    }
    list.innerHTML = state.skills.map((skill, index) => {
      const preview = iconPreview(skill.icon, skill.name);
      return `
        <div class="item-card" data-id="${escapeHTML(skill.id)}">
          <div class="item-card-head">
            <div class="item-card-title">
              <span class="item-index">${index + 1}</span>
              <span>${escapeHTML(skill.name || "New skill")}</span>
            </div>
            <div class="item-card-actions">
              <button class="icon-btn" type="button" data-action="move-skill-up" data-id="${escapeHTML(skill.id)}" aria-label="Move up"><i class="fa-solid fa-arrow-up"></i></button>
              <button class="icon-btn" type="button" data-action="move-skill-down" data-id="${escapeHTML(skill.id)}" aria-label="Move down"><i class="fa-solid fa-arrow-down"></i></button>
              <button class="icon-btn danger" type="button" data-action="delete-skill" data-id="${escapeHTML(skill.id)}" aria-label="Delete"><i class="fa-solid fa-trash"></i></button>
            </div>
          </div>
          <div class="item-fields">
            <label class="field">
              <span class="field-label">Skill name</span>
              <input type="text" data-field="skill-name" data-id="${escapeHTML(skill.id)}" value="${escapeHTML(skill.name)}" placeholder="e.g. React">
            </label>
            <label class="field">
              <div class="field-label-row">
                <span class="field-label">Icon class / image / text</span>
                <span class="icon-preview" id="icon-preview-${escapeHTML(skill.id)}">${preview}</span>
              </div>
              <input type="text" data-field="skill-icon" data-id="${escapeHTML(skill.id)}" value="${escapeHTML(skill.icon)}" placeholder="e.g. fa-brands fa-react">
              <span class="field-hint">Font Awesome class, image URL, or short text like <code>C++</code>.</span>
            </label>
          </div>
        </div>`;
    }).join("");
  }

  function iconPreview(icon, name) {
    const value = String(icon || "").trim();
    if (!value) return `<span class="icon-preview-text">${escapeHTML((name || "?").slice(0, 2).toUpperCase())}</span>`;
    if (/^[a-z0-9\-\s]+$/i.test(value) && value.includes("fa-")) {
      return `<i class="${escapeHTML(value)}" aria-hidden="true"></i>`;
    }
    if (/^(https?:\/\/|data:image\/)/i.test(value) || /\.(png|jpe?g|gif|webp|svg|avif)$/i.test(value)) {
      return `<img src="${escapeHTML(value)}" alt="">`;
    }
    return `<span class="icon-preview-text">${escapeHTML(value.slice(0, 4))}</span>`;
  }

  /* ---- projects ---- */
  function renderProjects() {
    const list = $("projects-list");
    if (!state.projects.length) {
      list.innerHTML = `<div class="empty-list">No projects yet. Add something you’ve built.</div>`;
      return;
    }
    list.innerHTML = state.projects.map((project, index) => `
      <div class="item-card" data-id="${escapeHTML(project.id)}">
        <div class="item-card-head">
          <div class="item-card-title">
            <span class="item-index">${index + 1}</span>
            <span>${escapeHTML(project.title || "New project")}</span>
          </div>
          <div class="item-card-actions">
            <button class="icon-btn" type="button" data-action="move-project-up" data-id="${escapeHTML(project.id)}" aria-label="Move up"><i class="fa-solid fa-arrow-up"></i></button>
            <button class="icon-btn" type="button" data-action="move-project-down" data-id="${escapeHTML(project.id)}" aria-label="Move down"><i class="fa-solid fa-arrow-down"></i></button>
            <button class="icon-btn danger" type="button" data-action="delete-project" data-id="${escapeHTML(project.id)}" aria-label="Delete"><i class="fa-solid fa-trash"></i></button>
          </div>
        </div>
        <div class="item-fields">
          <label class="field">
            <span class="field-label">Project title</span>
            <input type="text" data-field="project-title" data-id="${escapeHTML(project.id)}" value="${escapeHTML(project.title)}" placeholder="Project name">
          </label>
          <label class="field">
            <span class="field-label">Project link</span>
            <input type="url" data-field="project-link" data-id="${escapeHTML(project.id)}" value="${escapeHTML(project.link)}" placeholder="https://github.com/...">
          </label>
          <label class="field field-full">
            <span class="field-label">Description</span>
            <textarea rows="3" data-field="project-description" data-id="${escapeHTML(project.id)}" placeholder="What it is and what you built...">${escapeHTML(project.description)}</textarea>
          </label>
          <label class="field">
            <span class="field-label">Image path/URL (optional)</span>
            <input type="text" data-field="project-image" data-id="${escapeHTML(project.id)}" value="${escapeHTML(project.image)}" placeholder="screenshot.png or https://...">
          </label>
          <label class="field">
            <span class="field-label">Tags (comma separated)</span>
            <input type="text" data-field="project-tags" data-id="${escapeHTML(project.id)}" value="${escapeHTML((project.tags || []).join(", "))}" placeholder="JavaScript, Web App, API">
          </label>
        </div>
      </div>
    `).join("");
  }

  /* ---- education ---- */
  function renderEducation() {
    const list = $("education-list");
    if (!state.education.length) {
      list.innerHTML = `<div class="empty-list">No education entries yet.</div>`;
      return;
    }
    list.innerHTML = state.education.map((edu, index) => `
      <div class="item-card" data-id="${escapeHTML(edu.id)}">
        <div class="item-card-head">
          <div class="item-card-title">
            <span class="item-index">${index + 1}</span>
            <span>${escapeHTML(edu.title || "New education entry")}</span>
          </div>
          <div class="item-card-actions">
            <button class="icon-btn" type="button" data-action="move-edu-up" data-id="${escapeHTML(edu.id)}" aria-label="Move up"><i class="fa-solid fa-arrow-up"></i></button>
            <button class="icon-btn" type="button" data-action="move-edu-down" data-id="${escapeHTML(edu.id)}" aria-label="Move down"><i class="fa-solid fa-arrow-down"></i></button>
            <button class="icon-btn danger" type="button" data-action="delete-edu" data-id="${escapeHTML(edu.id)}" aria-label="Delete"><i class="fa-solid fa-trash"></i></button>
          </div>
        </div>
        <div class="item-fields">
          <label class="field">
            <span class="field-label">Degree / title</span>
            <input type="text" data-field="edu-title" data-id="${escapeHTML(edu.id)}" value="${escapeHTML(edu.title)}" placeholder="e.g. BCA">
          </label>
          <label class="field">
            <span class="field-label">Place / institution</span>
            <input type="text" data-field="edu-place" data-id="${escapeHTML(edu.id)}" value="${escapeHTML(edu.place)}" placeholder="School or college name">
          </label>
          <label class="field">
            <span class="field-label">Period</span>
            <input type="text" data-field="edu-period" data-id="${escapeHTML(edu.id)}" value="${escapeHTML(edu.period)}" placeholder="e.g. 2023 - Present">
          </label>
          <label class="field field-full">
            <span class="field-label">Description</span>
            <textarea rows="3" data-field="edu-description" data-id="${escapeHTML(edu.id)}" placeholder="A short note...">${escapeHTML(edu.description)}</textarea>
          </label>
        </div>
      </div>
    `).join("");
  }

  /* ---------- mutations ---------- */
  function addSkill() {
    state.skills.push(normalizeSkill({ name: "", icon: "fa-solid fa-code" }));
    renderSkills();
    focusLast("#skills-list input[data-field='skill-name']");
  }
  function addProject() {
    state.projects.unshift(normalizeProject({ title: "", description: "", image: "", link: "", tags: [] }));
    renderProjects();
    focusFirst("#projects-list input[data-field='project-title']");
  }
  function addEducation() {
    state.education.unshift(normalizeEducation({ title: "", place: "", period: "", description: "" }));
    renderEducation();
    focusFirst("#education-list input[data-field='edu-title']");
  }

  function focusLast(selector) {
    const els = document.querySelectorAll(selector);
    if (els.length) els[els.length - 1].focus();
  }
  function focusFirst(selector) {
    const el = document.querySelector(selector);
    if (el) el.focus();
  }

  function moveItem(arr, id, dir) {
    const idx = arr.findIndex((x) => x.id === id);
    if (idx < 0) return;
    const next = idx + dir;
    if (next < 0 || next >= arr.length) return;
    const [item] = arr.splice(idx, 1);
    arr.splice(next, 0, item);
  }

  function deleteById(arrName, id, label) {
    const arr = state[arrName];
    const idx = arr.findIndex((x) => x.id === id);
    if (idx < 0) return;
    const name = arr[idx].name || arr[idx].title || label;
    if (!confirm(`Delete "${name}"? This will be removed when you publish.`)) return;
    arr.splice(idx, 1);
    renderAll();
  }

  function handleListClick(e) {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const action = btn.getAttribute("data-action");
    const id = btn.getAttribute("data-id");

    switch (action) {
      case "delete-skill": return deleteById("skills", id, "this skill");
      case "delete-project": return deleteById("projects", id, "this project");
      case "delete-edu": return deleteById("education", id, "this entry");
      case "move-skill-up": moveItem(state.skills, id, -1); return renderSkills();
      case "move-skill-down": moveItem(state.skills, id, 1); return renderSkills();
      case "move-project-up": moveItem(state.projects, id, -1); return renderProjects();
      case "move-project-down": moveItem(state.projects, id, 1); return renderProjects();
      case "move-edu-up": moveItem(state.education, id, -1); return renderEducation();
      case "move-edu-down": moveItem(state.education, id, 1); return renderEducation();
    }
  }

  function handleListInput(e) {
    const el = e.target;
    const field = el.getAttribute("data-field");
    const id = el.getAttribute("data-id");
    if (!field || !id) return;

    if (field.startsWith("skill-")) {
      const skill = state.skills.find((s) => s.id === id);
      if (!skill) return;
      if (field === "skill-name") skill.name = el.value;
      if (field === "skill-icon") {
        skill.icon = el.value;
        const preview = document.getElementById(`icon-preview-${id}`);
        if (preview) preview.innerHTML = iconPreview(el.value, skill.name);
      }
      // update visible title
      const title = el.closest(".item-card")?.querySelector(".item-card-title span:last-child");
      if (title && field === "skill-name") title.textContent = el.value || "New skill";
    }

    if (field.startsWith("project-")) {
      const project = state.projects.find((p) => p.id === id);
      if (!project) return;
      if (field === "project-title") { project.title = el.value; const t = el.closest(".item-card")?.querySelector(".item-card-title span:last-child"); if (t) t.textContent = el.value || "New project"; }
      if (field === "project-link") project.link = el.value;
      if (field === "project-description") project.description = el.value;
      if (field === "project-image") project.image = el.value;
      if (field === "project-tags") project.tags = el.value.split(",").map((t) => t.trim()).filter(Boolean);
    }

    if (field.startsWith("edu-")) {
      const edu = state.education.find((x) => x.id === id);
      if (!edu) return;
      if (field === "edu-title") { edu.title = el.value; const t = el.closest(".item-card")?.querySelector(".item-card-title span:last-child"); if (t) t.textContent = el.value || "New education entry"; }
      if (field === "edu-place") edu.place = el.value;
      if (field === "edu-period") edu.period = el.value;
      if (field === "edu-description") edu.description = el.value;
    }
  }

  /* ---------- publish ---------- */
  function collectState() {
    readProfileForm();
    // arrays are already live-updated from inputs
    // clean tags/empties lightly (keep empty rows so user can fill them)
    return {
      profile: {
        name: state.profile.name,
        tagline: state.profile.tagline,
        bio: state.profile.bio,
        avatar: state.profile.avatar,
        email: state.profile.email,
        socials: { ...state.profile.socials }
      },
      skills: state.skills.map((s) => ({ name: s.name.trim(), icon: s.icon.trim() })),
      education: state.education.map((e) => ({
        title: e.title.trim(),
        place: e.place.trim(),
        period: e.period.trim(),
        description: e.description.trim()
      })),
      projects: state.projects.map((p) => ({
        title: p.title.trim(),
        description: p.description.trim(),
        image: p.image.trim(),
        link: p.link.trim(),
        tags: Array.isArray(p.tags) ? p.tags.map((t) => String(t).trim()).filter(Boolean) : []
      }))
    };
  }

  async function publish() {
    if (!password) {
      showStatus("Session password missing. Please log out and log in again.", "error");
      return;
    }

    const cfg = getConfig();
    saveConfig(cfg);
    const payload = collectState();

    const publishBtn = $("publish-btn");
    const publishBtn2 = $("publish-btn-settings");
    const setBusy = (busy) => {
      [publishBtn, publishBtn2].forEach((b) => {
        if (!b) return;
        b.disabled = busy;
        b.innerHTML = busy
          ? '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Publishing...'
          : '<i class="fa-solid fa-cloud-arrow-up" aria-hidden="true"></i> Publish' + (b.id === "publish-btn" ? " changes" : " to GitHub");
      });
    };

    setBusy(true);
    showStatus("Publishing to GitHub...", "info");

    try {
      const res = await fetch(SAVE_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password,
          owner: cfg.owner,
          repo: cfg.repo,
          branch: cfg.branch,
          path: cfg.path,
          content: payload,
          message: `chore: update portfolio content (${new Date().toISOString().slice(0, 16).replace("T", " ")})`
        })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Publish failed (HTTP ${res.status}).`);
      }

      showStatus("Published! Vercel will redeploy your site in about a minute.", "success");
    } catch (err) {
      const msg = String(err.message || err);
      if (msg.includes("404") || msg.toLowerCase().includes("not found")) {
        showStatus("Publish API not found. Deploy this repo to Vercel and add the required environment variables (see Settings).", "error");
      } else {
        showStatus(msg, "error");
      }
    } finally {
      setBusy(false);
    }
  }

  /* ---------- import/export ---------- */
  function exportData() {
    const payload = collectState();
    const blob = new Blob([JSON.stringify(payload, null, 2) + "\n"], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "data.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showStatus("Exported data.json.", "success");
  }

  async function importData(file) {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      state = normalizeData(parsed);
      renderAll();
      showStatus(`Imported ${file.name}. Review and click “Publish changes” when ready.`, "success");
    } catch (err) {
      showStatus("Import failed: invalid JSON file.", "error");
    } finally {
      $("import-input").value = "";
    }
  }

  /* ---------- tabs ---------- */
  function setupTabs() {
    const tabs = Array.from(document.querySelectorAll(".dash-tab[data-tab]"));
    const panels = Array.from(document.querySelectorAll(".dash-panel"));

    const names = {
      profile: "Profile",
      skills: "Skills",
      projects: "Projects",
      education: "Education",
      settings: "Settings & Publish"
    };

    function activate(name) {
      tabs.forEach((t) => t.classList.toggle("active", t.getAttribute("data-tab") === name));
      panels.forEach((p) => p.classList.toggle("hidden", p.id !== `panel-${name}`));
      $("panel-title").textContent = names[name] || name;
      const kicker = $("panel-kicker");
      kicker.textContent = name === "settings" ? "Deploy" : "Manage";
      // sync settings publish button label state
    }

    tabs.forEach((tab) => {
      tab.addEventListener("click", () => activate(tab.getAttribute("data-tab")));
    });
  }

  function bindAutoSaveConfig() {
    ["cfg-owner", "cfg-repo", "cfg-branch", "cfg-path"].forEach((id) => {
      const el = $(id);
      if (el) el.addEventListener("change", () => saveConfig(getConfig()));
    });
  }

  /* ---------- wire up ---------- */
  function bindEvents() {
    $("login-form").addEventListener("submit", handleLogin);
    $("logout-btn").addEventListener("click", logout);

    $("add-skill-btn").addEventListener("click", addSkill);
    $("add-project-btn").addEventListener("click", addProject);
    $("add-education-btn").addEventListener("click", addEducation);

    document.addEventListener("click", handleListClick);
    document.addEventListener("input", handleListInput);

    $("reload-btn").addEventListener("click", async () => {
      await loadData();
      renderAll();
      showStatus("Reloaded from data.json.", "info");
    });

    $("publish-btn").addEventListener("click", publish);
    $("publish-btn-settings").addEventListener("click", publish);
    $("export-btn").addEventListener("click", exportData);
    $("import-input").addEventListener("change", (e) => importData(e.target.files[0]));
  }

  async function init() {
    bindEvents();
    setupTabs();

    // Restore session (password must be re-entered after tab close; we never persist it)
    if (isAuthed()) {
      // Session flag exists but we don't have the password in memory after a refresh.
      // Ask them to log in again for security.
      setAuthed(false);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

