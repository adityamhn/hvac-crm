// Founder CRM — LinkedIn profile importer v5
// Uses document.body.innerText (all visible text on the page) — no fragile CSS selectors.
// This is equivalent to the user manually reading and copying the page.

const CRM_URL = "http://127.0.0.1:8765";
const BTN_ID   = "founder-crm-btn";
const PANEL_ID = "founder-crm-panel";

// ─── Text extraction ─────────────────────────────────────────────────────────

function extract() {
  // Split page text into clean non-empty lines
  const lines = document.body.innerText
    .split("\n")
    .map(l => l.trim())
    .filter(l => l.length > 0);

  // ── Name — document.title is always "Name | LinkedIn" ─────────────────────
  const name = document.title.replace(/\s*\|.*$/, "").trim();
  const ni = lines.findIndex(l => l === name);

  // ── Headline + Location — scan lines just after name ──────────────────────
  const SKIP = [
    /^(He|She|They|Ze|Xe|She)\//i,              // pronouns
    /^·\s*(1st|2nd|3rd|LION)$/i,                // connection degree
    /^·$/,                                        // stray bullets
    /^\d+(\.\d+)?[KMB]?\s*(followers|connections)/i,
    /^(Contact info|Follow|Message|Connect|More|Send|View in Sales Navigator)$/i,
  ];
  const LOC_RE = /^[A-Z][a-zA-Z .'-]+,\s+[A-Za-z .'-]+(,\s+[A-Za-z .'-]+)?$/;

  let headline = "", location = "";
  if (ni >= 0) {
    for (let i = ni + 1; i < Math.min(ni + 20, lines.length); i++) {
      const l = lines[i];
      if (SKIP.some(r => r.test(l))) continue;
      if (/^(Contact info|Message|Follow)/.test(l)) break;
      if (!location && LOC_RE.test(l) && l.includes(",")) { location = l; continue; }
      if (!headline && l.length > 5) { headline = l; }
      if (headline && location) break;
    }
  }

  // ── Current company — LinkedIn puts it right after "Contact info" in header ─
  let headerCompany = "";
  const ciIdx = lines.indexOf("Contact info");
  if (ciIdx >= 0) {
    for (let i = ciIdx + 1; i < Math.min(ciIdx + 6, lines.length); i++) {
      const l = lines[i];
      if (l.length > 1 && !/^(Message|Follow|·|View|More|Send)/.test(l)) {
        headerCompany = l; break;
      }
    }
  }

  // ── Experience section — parses "Company logo" → role → company line ────────
  // LinkedIn alt text for company logos appears in innerText as "CompanyName logo"
  let expCompany = "", role = "";
  const expIdx = lines.indexOf("Experience");
  if (expIdx >= 0) {
    for (let i = expIdx + 1; i < Math.min(expIdx + 40, lines.length); i++) {
      const l = lines[i];
      if (!expCompany && l.endsWith(" logo")) {
        expCompany = l.slice(0, -5).trim();
      } else if (expCompany && !role) {
        // Skip employment-type words and company name repetitions, look for job title
        if (/^(Full-time|Part-time|Contract|Freelance|Intern)/.test(l)) continue;
        if (/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{4}/.test(l)) break;
        if (/\d+\s*(yr|mos|mo|yrs)/.test(l) && l.length < 20) continue; // "3 yrs", "6 mos"
        if (l.includes("·") && l.length < 40) continue; // "Company · Full-time"
        if (l === expCompany) continue; // LinkedIn repeats the company name after the logo
        if (l.length > 3) { role = l; break; }
      }
    }
  }

  // ── About / bio ───────────────────────────────────────────────────────────
  let about = "";
  const aboutIdx = lines.indexOf("About");
  if (aboutIdx >= 0) {
    const parts = [];
    for (let i = aboutIdx + 1; i < Math.min(aboutIdx + 80, lines.length); i++) {
      const l = lines[i];
      if (/^(Top skills|Featured|Activity|Experience|Education|Skills|Licenses|Volunteer|Projects|Courses|Publications|Patents|Recommendations)$/.test(l)) break;
      parts.push(l);
    }
    about = parts.join(" ").replace(/…\s*more$/i, "").replace(/\s+/g, " ").trim();
    // Truncate to 1000 chars to keep it manageable
    if (about.length > 1000) about = about.slice(0, 1000) + "…";
  }

  // ── Education — first entry after "Education" header ─────────────────────
  let education = "";
  const eduIdx = lines.indexOf("Education");
  if (eduIdx >= 0) {
    for (let i = eduIdx + 1; i < Math.min(eduIdx + 8, lines.length); i++) {
      const l = lines[i];
      if (l.endsWith(" logo")) { education = l.slice(0, -5).trim(); break; }
      if (l.length > 3 && !l.startsWith("·") && !/^\d/.test(l)) { education = l; break; }
    }
  }

  // ── Profile photo — find img whose alt text contains the person's name ────
  // Only pick images hosted on LinkedIn's CDN (licdn.com), skip tiny icons.
  let photo_url = "";
  const nameParts = name.toLowerCase().split(" ").filter(p => p.length > 2);
  const allImgs = Array.from(document.querySelectorAll("img"));
  const profileImg = allImgs.find(img => {
    if (!img.src || !img.src.includes("licdn.com")) return false;
    if ((img.naturalWidth || img.width) < 50) return false;
    const alt = (img.alt || img.getAttribute("aria-label") || "").toLowerCase();
    return nameParts.some(part => alt.includes(part));
  });
  if (profileImg) photo_url = profileImg.src;

  // ── Final assembly ────────────────────────────────────────────────────────
  const company = expCompany || headerCompany;
  const finalRole = role; // only from Experience section — headline is unreliable

  console.log("[CRM extract]", { name, headline, role: finalRole, company, location, photo: !!photo_url, about: about.slice(0, 60), education });

  return {
    name,
    headline,
    role: finalRole,
    company,
    location,
    linkedin_url: window.location.href.split("?")[0],
    photo_url: photo_url || undefined,
    about:     about     || undefined,
    education: education || undefined,
  };
}

// ─── Preview panel ────────────────────────────────────────────────────────────

function showPanel(data, onConfirm) {
  document.getElementById(PANEL_ID)?.remove();

  const panel = document.createElement("div");
  panel.id = PANEL_ID;
  Object.assign(panel.style, {
    position: "fixed", bottom: "80px", right: "28px", zIndex: "99999",
    background: "#fff", border: "1px solid #e2e8f0", borderRadius: "12px",
    padding: "16px", width: "310px", boxShadow: "0 8px 24px rgba(0,0,0,0.18)",
    fontFamily: "system-ui, -apple-system, sans-serif", fontSize: "13px", color: "#1e293b",
  });

  const rows = [
    ["Name",     data.name],
    ["Headline", data.headline],
    ["Role",     data.role !== data.headline ? data.role : ""],
    ["Company",  data.company],
    ["Location", data.location],
    ["Photo",    data.photo_url ? "✓" : "—"],
    ["About",    data.about ? "✓ " + data.about.slice(0, 40) + "…" : "—"],
    ["Education",data.education],
  ].filter(([, v]) => v);

  panel.innerHTML = `
    <div style="font-weight:700;margin-bottom:10px;color:#6366f1;font-size:14px">
      🔍 Preview — confirm before saving
    </div>
    ${rows.map(([k, v]) => `
      <div style="display:flex;gap:8px;padding:4px 0;border-bottom:1px solid #f1f5f9">
        <span style="color:#94a3b8;width:68px;flex-shrink:0;font-size:11px;padding-top:1px">${k}</span>
        <span style="font-weight:500;word-break:break-word;font-size:12px;flex:1">${v}</span>
      </div>
    `).join("")}
    <div style="display:flex;gap:8px;margin-top:12px">
      <button id="crm-confirm"
        style="flex:1;padding:8px;background:#6366f1;color:#fff;border:none;border-radius:6px;cursor:pointer;font-weight:600;font-size:13px">
        Add to CRM
      </button>
      <button id="crm-cancel"
        style="padding:8px 14px;background:#f1f5f9;border:none;border-radius:6px;cursor:pointer;font-size:13px">
        Cancel
      </button>
    </div>
  `;

  document.body.appendChild(panel);
  document.getElementById("crm-confirm").onclick = () => { panel.remove(); onConfirm(data); };
  document.getElementById("crm-cancel").onclick  = () => panel.remove();
}

// ─── Submit ───────────────────────────────────────────────────────────────────

async function submitToCRM(data, btn) {
  btn.textContent = "Creating…";
  btn.disabled = true;
  try {
    const res = await fetch(`${CRM_URL}/api/linkedin/prefill`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const contact = await res.json();
    window.open(`${CRM_URL}/contacts/${contact.id}`, "_blank");
    btn.textContent = "Added ✓";
    btn.style.background = "#10b981";
    setTimeout(() => {
      btn.textContent = "Add to CRM";
      btn.style.background = "#6366f1";
      btn.disabled = false;
    }, 3000);
  } catch (err) {
    console.error("[CRM]", err);
    btn.textContent = "CRM offline";
    btn.style.background = "#ef4444";
    setTimeout(() => {
      btn.textContent = "Add to CRM";
      btn.style.background = "#6366f1";
      btn.disabled = false;
    }, 4000);
  }
}

// ─── Button ───────────────────────────────────────────────────────────────────

function injectButton() {
  document.getElementById(BTN_ID)?.remove();
  document.getElementById(PANEL_ID)?.remove();
  if (!window.location.pathname.startsWith("/in/")) return;

  const btn = document.createElement("button");
  btn.id = BTN_ID;
  btn.textContent = "Add to CRM";
  Object.assign(btn.style, {
    position: "fixed", bottom: "28px", right: "28px", zIndex: "99999",
    padding: "10px 18px", background: "#6366f1", color: "#fff",
    border: "none", borderRadius: "8px", fontSize: "14px", fontWeight: "600",
    cursor: "pointer", boxShadow: "0 4px 14px rgba(99,102,241,0.4)",
    fontFamily: "system-ui, -apple-system, sans-serif",
  });

  btn.onmouseenter = () => (btn.style.background = "#4f46e5");
  btn.onmouseleave = () => (btn.style.background = "#6366f1");

  btn.onclick = () => {
    if (document.getElementById(PANEL_ID)) {
      document.getElementById(PANEL_ID).remove();
      return;
    }
    const data = extract();
    showPanel(data, (confirmed) => submitToCRM(confirmed, btn));
  };

  document.body.appendChild(btn);
}

// ─── Init — wait for LinkedIn's React to finish rendering ────────────────────

setTimeout(injectButton, 2500);

const _push = history.pushState.bind(history);
history.pushState = (...a) => { _push(...a); setTimeout(injectButton, 2500); };
window.addEventListener("popstate", () => setTimeout(injectButton, 2500));
