import API from "./api.js";

const FRAME_COLORS = {
  threat: "var(--frame-threat)",
  consciousness: "var(--frame-consciousness)",
  scientific: "var(--frame-scientific)",
  spiritual: "var(--frame-spiritual)",
  whistleblower: "var(--frame-whistleblower)",
  ancient: "var(--frame-ancient)",
  breakaway: "var(--frame-breakaway)",
  debunk: "var(--frame-debunk)",
  controlled_disclosure: "var(--frame-controlled-disclosure)",
  spiritual_capture: "var(--frame-spiritual-capture)",
  commercial: "var(--frame-commercial)",
};

const SOURCE_TYPE_LABELS = {
  congressional: "Congressional",
  court: "Court",
  foia: "FOIA",
  government: "Government",
  journalism: "Journalism",
  academic: "Academic",
  archive: "Archive",
  documentary: "Documentary",
  book: "Book",
  podcast: "Podcast",
  testimony: "Testimony",
  leaked: "Leaked",
  other: "Other",
};

function formatTier(t) {
  return t.replace(/_/g, " ");
}

function formatDepth(d) {
  return d.replace(/_/g, " ");
}

async function renderSourceCards(sourceIds) {
  if (!sourceIds || !sourceIds.length) return "";
  let html = `<div class="source-cards">`;
  for (const sid of sourceIds) {
    const src = await API.getSource(sid);
    if (!src) {
      html += `<span class="source-id-missing">${esc(sid)}</span>`;
      continue;
    }
    if (src.url) {
      html += `<a class="source-card source-card-linked" href="${esc(src.url)}" target="_blank" rel="noopener" data-source-id="${esc(sid)}">`;
    } else {
      html += `<div class="source-card" data-source-id="${esc(sid)}">`;
    }
    html += `<div class="source-card-header">`;
    html += `<span class="source-type-badge">${SOURCE_TYPE_LABELS[src.source_type] || src.source_type}</span>`;
    if (src.year) html += `<span class="source-year">${src.year}</span>`;
    if (src.url) html += `<span class="source-link-icon">&#8599;</span>`;
    html += `</div>`;
    html += `<div class="source-card-title">${esc(src.title)}</div>`;
    if (src.author) html += `<div class="source-card-author">${esc(src.author)}</div>`;
    if (src.reliability_note) html += `<div class="source-card-reliability">${esc(src.reliability_note)}</div>`;
    html += src.url ? `</a>` : `</div>`;
  }
  html += `</div>`;
  return html;
}

export async function showVoice(id, onNavigate) {
  const voice = await API.getVoice(id);
  if (!voice) return;

  const panel = document.getElementById("voice-panel");
  const content = document.getElementById("panel-content");
  panel.classList.remove("hidden");

  let html = `<div class="voice-header">`;
  html += `<h2>${esc(voice.name)}</h2>`;
  if (voice.aliases) html += `<div style="font-size:0.75rem;color:var(--text-dim)">${esc(voice.aliases)}</div>`;
  if (voice.status) html += `<div style="font-size:0.7rem;color:var(--text-dim);margin-top:0.15rem">${esc(voice.status)}</div>`;

  html += `<div class="voice-badges">`;
  html += `<span class="badge badge-tier">${formatTier(voice.legitimacy_tier)}</span>`;
  if (voice.ic_connection) {
    html += `<span class="badge badge-ic" data-depth="${voice.ic_connection.depth}">IC: ${formatDepth(voice.ic_connection.depth)}</span>`;
  }
  for (const frame of voice.narrative_frames) {
    html += `<span class="badge badge-frame" style="color:${FRAME_COLORS[frame] || "var(--text-dim)"};border-color:${FRAME_COLORS[frame] || "var(--border)"}">${frame.replace(/_/g, " ")}</span>`;
  }
  html += `</div></div>`;

  if (voice.bio) {
    html += `<p class="voice-bio">${esc(voice.bio)}</p>`;
  }

  // Credentials
  if (voice.credentials) {
    const cats = ["intelligence", "military", "government", "academic", "private_sector"];
    const hasAny = cats.some((c) => voice.credentials[c] && voice.credentials[c].length);
    if (hasAny) {
      html += `<div class="section-heading">Credentials</div>`;
      html += `<ul class="credentials-list">`;
      for (const cat of cats) {
        const items = voice.credentials[cat];
        if (items && items.length) {
          html += `<div class="cred-category">${cat.replace(/_/g, " ")}</div>`;
          for (const item of items) {
            html += `<li>${esc(item)}</li>`;
          }
        }
      }
      html += `</ul>`;
    }
  }

  // IC Connection detail
  if (voice.ic_connection && voice.ic_connection.evidence_basis) {
    html += `<div class="section-heading">IC Connection Evidence</div>`;
    html += `<div class="assessment-reasoning">${esc(voice.ic_connection.evidence_basis)}</div>`;
  }

  // Claims — now with inline source cards
  if (voice.claims && voice.claims.length) {
    html += `<div class="section-heading">Key Claims</div>`;
    for (const claim of voice.claims) {
      html += `<div class="claim-item" data-quality="${claim.evidence_quality}">`;
      html += `<div class="claim-text">${esc(claim.claim)}</div>`;
      html += `<div class="claim-quality" style="color:${qualityColor(claim.evidence_quality)}">${claim.evidence_quality.replace(/_/g, " ")}</div>`;
      if (claim.evidence_detail) {
        html += `<div class="claim-detail">${esc(claim.evidence_detail)}</div>`;
      }
      if (claim.source_ids && claim.source_ids.length) {
        html += await renderSourceCards(claim.source_ids);
      }
      html += `</div>`;
    }
  }

  // Campaign Funding (legislators)
  if (voice.campaign_funding) {
    const cf = voice.campaign_funding;
    html += `<div class="section-heading">Campaign Funding</div>`;
    html += `<div class="campaign-funding">`;
    if (cf.defense_sector_total) {
      html += `<div class="funding-total"><span class="funding-label">Defense sector total:</span> ${esc(cf.defense_sector_total)}</div>`;
    }
    if (cf.top_defense_donors && cf.top_defense_donors.length) {
      html += `<div class="funding-donors">`;
      for (const donor of cf.top_defense_donors) {
        html += `<div class="donor-item">`;
        html += `<span class="donor-name">${esc(donor.name)}</span>`;
        html += `<span class="donor-amount">${esc(donor.amount)}</span>`;
        if (donor.cycle) html += `<span class="donor-cycle">${esc(donor.cycle)}</span>`;
        if (donor.notes) html += `<div class="donor-notes">${esc(donor.notes)}</div>`;
        html += `</div>`;
      }
      html += `</div>`;
    }
    if (cf.conflict_note) {
      html += `<div class="funding-conflict">${esc(cf.conflict_note)}</div>`;
    }
    html += `</div>`;
  }

  // Financial Interests
  if (voice.financial_interests) {
    html += `<div class="section-heading">Financial Interests</div>`;
    html += `<span class="badge financial-badge" style="color:${captureColor(voice.financial_interests.capture_level)};border-color:${captureColor(voice.financial_interests.capture_level)}">Capture: ${voice.financial_interests.capture_level}</span>`;
    if (voice.financial_interests.details) {
      for (const d of voice.financial_interests.details) {
        html += `<div class="financial-detail"><strong>${d.type}:</strong> ${esc(d.description)}</div>`;
      }
    }
  }

  // Assessment
  if (voice.assessment) {
    html += `<div class="section-heading">Editorial Assessment</div>`;
    html += `<div class="assessment-summary">${esc(voice.assessment.summary)}</div>`;
    if (voice.assessment.reasoning) {
      html += `<div class="assessment-reasoning">${esc(voice.assessment.reasoning)}</div>`;
    }
    if (voice.assessment.last_updated) {
      html += `<div style="font-size:0.65rem;color:var(--text-dim);margin-top:0.25rem">Last reviewed: ${voice.assessment.last_updated}</div>`;
    }
  }

  // Connections — now with expandable descriptions
  const connections = await API.getConnections(id);
  if (connections.length) {
    html += `<div class="section-heading">Connections (${connections.length})</div>`;
    for (const conn of connections) {
      const sourceId = (conn.source && conn.source.id) ? conn.source.id : conn.source;
      const targetId = (conn.target && conn.target.id) ? conn.target.id : conn.target;
      const otherId = sourceId === id ? targetId : sourceId;
      const other = await API.getVoice(otherId);
      const otherName = other ? other.name : otherId;
      html += `<div class="connection-block">`;
      html += `<div class="connection-item" data-voice-id="${otherId}">`;
      html += `<span class="connection-type">${conn.relationship.replace(/_/g, " ")}</span>`;
      html += `<span class="connection-name">${esc(otherName)}</span>`;
      html += `<span class="connection-evidence" data-tier="${conn.evidence}">${conn.evidence}</span>`;
      html += `</div>`;
      if (conn.description) {
        html += `<div class="connection-description">${esc(conn.description)}</div>`;
      }
      html += `</div>`;
    }
  }

  // Referenced Sources (all unique sources for this voice)
  if (voice.source_ids && voice.source_ids.length) {
    html += `<div class="section-heading">Referenced Sources (${voice.source_ids.length})</div>`;
    html += await renderSourceCards(voice.source_ids);
  }

  content.innerHTML = html;

  content.querySelectorAll(".connection-item").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      const vid = el.dataset.voiceId;
      if (vid && onNavigate) onNavigate(vid);
    });
  });

  content.querySelectorAll(".connection-block").forEach((block) => {
    const desc = block.querySelector(".connection-description");
    if (desc) {
      const item = block.querySelector(".connection-item");
      const toggle = document.createElement("button");
      toggle.className = "conn-toggle";
      toggle.textContent = "▸";
      toggle.title = "Show details";
      item.prepend(toggle);
      desc.classList.add("collapsed");
      toggle.addEventListener("click", (e) => {
        e.stopPropagation();
        desc.classList.toggle("collapsed");
        toggle.textContent = desc.classList.contains("collapsed") ? "▸" : "▾";
      });
    }
  });
}

export function hideVoice() {
  document.getElementById("voice-panel").classList.add("hidden");
}

function qualityColor(q) {
  const map = {
    documented: "var(--evidence-documented)",
    corroborated: "var(--evidence-credible)",
    testimony_only: "var(--evidence-inference)",
    mixed: "var(--evidence-credible)",
    debunked: "var(--evidence-speculative)",
    unfalsifiable: "var(--text-dim)",
  };
  return map[q] || "var(--text-dim)";
}

function captureColor(level) {
  const map = {
    none: "var(--evidence-documented)",
    low: "var(--evidence-credible)",
    moderate: "var(--evidence-inference)",
    high: "var(--evidence-speculative)",
    primary_business: "var(--frame-spiritual-capture)",
  };
  return map[level] || "var(--text-dim)";
}

function esc(s) {
  if (!s) return "";
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
