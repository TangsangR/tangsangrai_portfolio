/**
 * Portfolio renderer
 * - Loads content from data.json (single source of truth)
 * - Renders skills, education, projects, and profile/socials
 * - Handles nav, contact mailto, and small UI behaviors
 */
(() => {
  "use strict";

  const DATA_URL = "data.json";

  // Fallback so the site still renders if opened as file:// (fetch blocked).
  const DEFAULT_DATA = {
    "profile": {
      "name": "Tangsang Rai",
      "tagline": "Developer",
      "bio": "I'm a BCA student, a passionate learner, and always eager to learn new things. I'm currently learning web development and have a keen interest in programming.",
      "avatar": "assets/images/profile/img1.jpg",
      "location": "",
      "email": "tangsangrai2@gmail.com",
      "resume": "",
      "socials": {
        "github": "https://github.com/TangsangR",
        "telegram": "https://t.me/Tangsang002",
        "instagram": "https://www.instagram.com/tangsangrai02",
        "linkedin": ""
      }
    },
    "skills": [
      {
        "name": "HTML",
        "icon": "fa-brands fa-html5"
      },
      {
        "name": "CSS",
        "icon": "fa-brands fa-css3-alt"
      },
      {
        "name": "JavaScript",
        "icon": "fa-brands fa-js"
      },
      {
        "name": "Java",
        "icon": "fa-brands fa-java"
      },
      {
        "name": "Python",
        "icon": "fa-brands fa-python"
      },
      {
        "name": "PHP",
        "icon": "fa-brands fa-php"
      },
      {
        "name": "C",
        "icon": "C"
      },
      {
        "name": "C++",
        "icon": "C++"
      },
      {
        "name": "C#",
        "icon": "C#"
      }
    ],
    "education": [
      {
        "title": "Bachelor of Computer Applications (BCA)",
        "place": "",
        "period": "Present",
        "description": "Currently pursuing BCA."
      },
      {
        "title": "High School",
        "place": "",
        "period": "Completed",
        "description": "Completed high school with a strong academic performance."
      }
    ],
    "projects": [
      {
        "title": "AnimeRacer",
        "description": "A cel-shaded street racer built for fun and practice in C++17 and OpenGL.",
        "image": "",
        "link": "https://github.com/TangsangR/AnimeRacer",
        "tags": [
          "C++",
          "OpenGL",
          "Game Dev"
        ]
      },
      {
        "title": "Java Games Collection",
        "description": "A growing collection of handcrafted Java desktop games, built one experiment at a time.",
        "image": "",
        "link": "https://github.com/TangsangR/JavaGAmesCollection",
        "tags": [
          "Java",
          "Swing",
          "Games"
        ]
      },
      {
        "title": "Realtime Chat",
        "description": "Real-time chat with rooms, themes, and multiplayer games built in.",
        "image": "",
        "link": "https://github.com/TangsangR/Realtime_chat",
        "tags": [
          "JavaScript",
          "Realtime",
          "Web App"
        ]
      },
      {
        "title": "Simple Text Writer",
        "description": "A simple Java text editor inspired by Notepad, built and improved one feature at a time.",
        "image": "",
        "link": "https://github.com/TangsangR/Simple-text-writer",
        "tags": [
          "Java",
          "Desktop App",
          "Text Editor"
        ]
      }
    ]
  };

  /* ---------- helpers ---------- */
  const $ = (id) => document.getElementById(id);

  function escapeHTML(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeUrl(url) {
    const s = String(url || "").trim();
    if (!s) return "";
    if (s.startsWith("https://") || s.startsWith("http://") || s.startsWith("mailto:")) return s;
    return "";
  }

  function isImagePath(value) {
    const s = String(value || "").trim();
    if (!s) return false;
    if (/^(https?:\/\/|data:image\/)/i.test(s)) return true;
    return /\.(png|jpe?g|gif|webp|svg|avif)$/i.test(s);
  }

  function iconMarkup(icon, label) {
    const value = String(icon || "").trim();
    if (!value) {
      return `<span class="skill-icon-text" aria-hidden="true">${escapeHTML((label || "?").slice(0, 2).toUpperCase())}</span>`;
    }
    // Allow Font Awesome class strings like "fa-brands fa-html5" or "fa-solid fa-code"
    if (/^[a-z0-9\-\s]+$/i.test(value) && value.includes("fa-")) {
      return `<i class="${escapeHTML(value)}" aria-hidden="true"></i>`;
    }
    // Allow an image URL/path as an icon
    if (isImagePath(value)) {
      return `<img src="${escapeHTML(value)}" alt="" style="width:60%;height:60%;object-fit:contain;">`;
    }
    // Fallback: short text token (e.g. "C++")
    return `<span class="skill-icon-text" aria-hidden="true">${escapeHTML(value.slice(0, 4))}</span>`;
  }

  /* ---------- data ---------- */
  async function loadData() {
    try {
      const res = await fetch(DATA_URL, { cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      return mergeDefaults(data);
    } catch (err) {
      console.warn("Could not load data.json, using built-in defaults.", err);
      return DEFAULT_DATA;
    }
  }

  function mergeDefaults(data) {
    const d = data && typeof data === "object" ? data : {};
    return {
      profile: { ...DEFAULT_DATA.profile, ...(d.profile || {}), socials: { ...DEFAULT_DATA.profile.socials, ...((d.profile && d.profile.socials) || {}) } },
      skills: Array.isArray(d.skills) ? d.skills : DEFAULT_DATA.skills,
      education: Array.isArray(d.education) ? d.education : DEFAULT_DATA.education,
      projects: Array.isArray(d.projects) ? d.projects : DEFAULT_DATA.projects
    };
  }

  /* ---------- render ---------- */
  function renderProfile(profile) {
    const name = profile.name || "Tangsang Rai";
    const tagline = profile.tagline || "Developer";
    const bio = profile.bio || "";
    const avatar = profile.avatar || "assets/images/profile/img1.jpg";

    const nameEl = $("profile-name");
    const taglineEl = $("profile-tagline");
    const bioEl = $("profile-bio");
    const avatarEl = $("profile-avatar");

    if (nameEl) nameEl.textContent = name;
    if (taglineEl) taglineEl.textContent = tagline;
    if (bioEl) bioEl.textContent = bio;
    if (avatarEl) {
      avatarEl.src = avatar;
      avatarEl.alt = `Portrait of ${name}`;
    }

    document.title = `${name} | Portfolio`;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute("content", `${name} — ${tagline}. Portfolio, projects, skills, and education.`);

    renderSocials(profile.socials || {}, profile.email || "");
  }

  function renderSocials(socials, email) {
    const items = [];

    const github = safeUrl(socials.github);
    const linkedin = safeUrl(socials.linkedin);
    const instagram = safeUrl(socials.instagram);
    const telegram = safeUrl(socials.telegram);
    const mail = email ? `mailto:${String(email).trim()}` : "";

    if (github) items.push({ href: github, icon: "fa-brands fa-github", label: "GitHub" });
    if (linkedin) items.push({ href: linkedin, icon: "fa-brands fa-linkedin-in", label: "LinkedIn" });
    if (instagram) items.push({ href: instagram, icon: "fa-brands fa-instagram", label: "Instagram" });
    if (telegram) items.push({ href: telegram, icon: "fa-brands fa-telegram", label: "Telegram" });
    if (mail) items.push({ href: mail, icon: "fa-solid fa-envelope", label: "Email" });

    const socialWrap = $("social-icons");
    if (socialWrap) {
      socialWrap.innerHTML = items.map((it) => {
        const external = it.href.startsWith("http") ? ' target="_blank" rel="noopener noreferrer"' : "";
        return `<a class="social-icon" href="${escapeHTML(it.href)}" aria-label="${escapeHTML(it.label)}"${external}><i class="${it.icon}" aria-hidden="true"></i></a>`;
      }).join("");
    }

    const footerWrap = $("footer-socials");
    if (footerWrap) {
      footerWrap.innerHTML = items.map((it) => {
        const external = it.href.startsWith("http") ? ' target="_blank" rel="noopener noreferrer"' : "";
        return `<a class="footer-social" href="${escapeHTML(it.href)}" aria-label="${escapeHTML(it.label)}"${external}><i class="${it.icon}" aria-hidden="true"></i></a>`;
      }).join("");
    }
  }

  function renderSkills(skills) {
    const grid = $("skills-grid");
    if (!grid) return;
    if (!skills.length) {
      grid.innerHTML = `<p class="empty-state">No skills added yet.</p>`;
      return;
    }
    grid.innerHTML = skills.map((skill) => {
      const name = escapeHTML(skill.name || "Untitled");
      const icon = iconMarkup(skill.icon, skill.name);
      return `
        <article class="skill-card">
          <div class="skill-icon">${icon}</div>
          <h3 class="skill-name">${name}</h3>
        </article>`;
    }).join("");
  }

  function renderProjects(projects) {
    const grid = $("projects-grid");
    if (!grid) return;
    if (!projects.length) {
      grid.innerHTML = `<p class="empty-state">No projects added yet. Check back soon.</p>`;
      return;
    }

    grid.innerHTML = projects.map((project) => {
      const title = escapeHTML(project.title || "Untitled Project");
      const desc = escapeHTML(project.description || "");
      const link = safeUrl(project.link);
      const image = String(project.image || "").trim();
      const tags = Array.isArray(project.tags) ? project.tags.filter(Boolean) : [];
      const hasImage = isImagePath(image);

      const media = hasImage
        ? `<div class="project-media"><img src="${escapeHTML(image)}" alt="${title} preview" loading="lazy"></div>`
        : `<div class="project-media"><div class="project-media-fallback" aria-hidden="true"><i class="fa-solid fa-code"></i></div></div>`;

      const tagsHtml = tags.length
        ? `<div class="project-tags">${tags.map((t) => `<span class="tag">${escapeHTML(t)}</span>`).join("")}</div>`
        : "";

      const linkHtml = link
        ? `<div class="project-links"><a class="project-link" href="${escapeHTML(link)}" target="_blank" rel="noopener noreferrer">View Project <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i></a></div>`
        : "";

      return `
        <article class="project-card">
          ${media}
          <div class="project-body">
            <h3 class="project-title">${title}</h3>
            <p class="project-desc">${desc}</p>
            ${tagsHtml}
            ${linkHtml}
          </div>
        </article>`;
    }).join("");
  }

  function renderEducation(items) {
    const list = $("education-list");
    if (!list) return;
    if (!items.length) {
      list.innerHTML = `<p class="empty-state">No education entries yet.</p>`;
      return;
    }

    list.innerHTML = items.map((item) => {
      const title = escapeHTML(item.title || "Untitled");
      const place = escapeHTML(item.place || "");
      const period = escapeHTML(item.period || "");
      const desc = escapeHTML(item.description || "");
      return `
        <article class="edu-card">
          <div class="edu-marker" aria-hidden="true"><i class="fa-solid fa-graduation-cap"></i></div>
          <div class="edu-body">
            ${period ? `<p class="edu-period">${period}</p>` : ""}
            <h3 class="edu-title">${title}</h3>
            ${place ? `<p class="edu-place">${place}</p>` : `<p class="edu-place"></p>`}
            ${desc ? `<p class="edu-desc">${desc}</p>` : ""}
          </div>
        </article>`;
    }).join("");
  }

  /* ---------- behaviors ---------- */
  function setupNav() {
    const toggle = document.querySelector(".nav-toggle");
    const nav = $("site-nav");
    if (!toggle || !nav) return;

    const setOpen = (open) => {
      toggle.classList.toggle("open", open);
      nav.classList.toggle("open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    };

    toggle.addEventListener("click", () => setOpen(!nav.classList.contains("open")));

    nav.querySelectorAll("a[href^='#']").forEach((link) => {
      link.addEventListener("click", () => setOpen(false));
    });

    document.addEventListener("click", (e) => {
      if (!nav.classList.contains("open")) return;
      if (toggle.contains(e.target) || nav.contains(e.target)) return;
      setOpen(false);
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") setOpen(false);
    });

    // Active section highlight
    const links = Array.from(nav.querySelectorAll(".nav-link[href^='#']"));
    const sections = links
      .map((a) => document.querySelector(a.getAttribute("href")))
      .filter(Boolean);

    const onScroll = () => {
      const offset = 140;
      let currentId = "";
      for (const section of sections) {
        const top = section.offsetTop - offset;
        const bottom = top + section.offsetHeight;
        if (window.scrollY >= top && window.scrollY < bottom) {
          currentId = "#" + section.id;
          break;
        }
      }
      links.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === currentId));
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  function setupBackToTop() {
    const btn = $("back-to-top");
    if (!btn) return;
    const toggle = () => btn.classList.toggle("visible", window.scrollY > 500);
    window.addEventListener("scroll", toggle, { passive: true });
    toggle();
    btn.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
  }

  function setupContact(profile) {
    const form = $("contact-form");
    const status = $("form-status");
    const note = $("form-note");
    if (!form) return;

    const email = String((profile && profile.email) || "").trim();
    if (note) {
      note.textContent = email
        ? `This opens Gmail compose (or your mail app) to send a message to ${email}.`
        : "This opens Gmail compose (or your mail app) with your message ready to send.";
    }

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = $("contact-name").value.trim();
      const fromEmail = $("contact-email").value.trim();
      const message = $("contact-message").value.trim();

      if (!name || !fromEmail || !message) {
        showStatus(status, "Please fill in all fields.", "error");
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fromEmail)) {
        showStatus(status, "Please enter a valid email address.", "error");
        return;
      }

      // Static-site friendly: open a pre-filled compose window.
      // The visitor still presses Send (a static site can't send email by itself).
      // For direct-to-inbox delivery (no mail app), wire this to Formspree/Web3Forms or a Vercel API.
      const to = email || "tangsangrai2@gmail.com";
      const subject = `Portfolio contact from ${name}`;
      const body = `Name: ${name}\nEmail: ${fromEmail}\n\n${message}`;

      const gmailUrl =
        "https://mail.google.com/mail/?view=cm&fs=1&tf=1" +
        "&to=" + encodeURIComponent(to) +
        "&su=" + encodeURIComponent(subject) +
        "&body=" + encodeURIComponent(body);

      const mailto = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

      // Prefer Gmail web compose (works for users who use Gmail in browser, like Brave).
      const opened = window.open(gmailUrl, "_blank");

      if (opened) {
        showStatus(status, "Gmail compose opened in a new tab. Press Send there to deliver your message.", "success");
      } else {
        // Popup blocked or unavailable: fall back to mailto, and show a manual link.
        window.location.href = mailto;
        showStatusHTML(
          status,
          'Could not open Gmail automatically. <a href="' + escapeHTML(gmailUrl) + '" target="_blank" rel="noopener noreferrer" style="color:#d86fd6;text-decoration:underline;">Click here to open Gmail</a> or <a href="' + escapeHTML(mailto) + '" style="color:#d86fd6;text-decoration:underline;">open your mail app</a>.',
          "error"
        );
      }

      form.reset();
    });
  }

  function showStatus(el, msg, type) {
    if (!el) return;
    el.textContent = msg;
    el.className = "form-status " + (type || "");
  }

  function showStatusHTML(el, html, type) {
    if (!el) return;
    el.innerHTML = html;
    el.className = "form-status " + (type || "");
  }

  function setFooterYear() {
    const el = $("footer-year");
    if (el) el.textContent = String(new Date().getFullYear());
  }

  /* ---------- init ---------- */
  async function init() {
    const data = await loadData();
    renderProfile(data.profile);
    renderSkills(data.skills);
    renderProjects(data.projects);
    renderEducation(data.education);
    setupNav();
    setupBackToTop();
    setupContact(data.profile);
    setFooterYear();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
