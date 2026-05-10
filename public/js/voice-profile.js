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

function formatTier(t) {
  return t.replace(/_/g, " ");
}

function formatDepth(d) {
  return d.replace(/_/g, " ");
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

  // Claims
  if (voice.claims && voice.claims.length) {
    html += `<div class="section-heading">Key Claims</div>`;
    for (const claim of voice.claims) {
      html += `<div class="claim-item" data-quality="${claim.evidence_quality}">`;
      html += `<div class="claim-text">${esc(claim.claim)}</div>`;
      html += `<div class="claim-quality" style="color:${qualityColor(claim.evidence_quality)}">${claim.evidence_quality.replace(/_/g, " ")}</div>`;
      if (claim.evidence_detail) {
        html += `<div class="claim-detail">${esc(claim.evidence_detail)}</div>`;
      }
      html += `</div>`;
    }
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

  // Connections
  const connections = await API.getConnections(id);
  if (connections.length) {
    html += `<div class="section-heading">Connections</div>`;
    for (const conn of connections) {
      const sourceId = (conn.source && conn.source.id) ? conn.source.id : conn.source;
      const targetId = (conn.target && conn.target.id) ? conn.target.id : conn.target;
      const otherId = sourceId === id ? targetId : sourceId;
      const other = await API.getVoice(otherId);
      const otherName = other ? other.name : otherId;
      html += `<div class="connection-item" data-voice-id="${otherId}">`;
      html += `<span class="connection-type">${conn.relationship.replace(/_/g, " ")}</span>`;
      html += `<span class="connection-name">${esc(otherName)}</span>`;
      html += `<span class="connection-evidence" data-tier="${conn.evidence}">${conn.evidence}</span>`;
      html += `</div>`;
    }
  }

  content.innerHTML = html;

  content.querySelectorAll(".connection-item").forEach((el) => {
    el.addEventListener("click", () => {
      const vid = el.dataset.voiceId;
      if (vid && onNavigate) onNavigate(vid);
    });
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
