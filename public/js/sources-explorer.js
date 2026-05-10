import API from "./api.js";

const TYPE_ORDER = [
  "congressional", "government", "foia", "testimony",
  "journalism", "academic", "documentary", "book",
  "podcast", "leaked", "court", "archive", "other",
];

const TYPE_LABELS = {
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

let isOpen = false;

export async function toggleSourcesExplorer() {
  const overlay = document.getElementById("sources-overlay");
  if (isOpen) {
    overlay.classList.add("hidden");
    isOpen = false;
    return;
  }
  isOpen = true;
  overlay.classList.remove("hidden");
  await renderSources();
}

export function closeSourcesExplorer() {
  document.getElementById("sources-overlay").classList.add("hidden");
  isOpen = false;
}

async function renderSources(filterType) {
  const container = document.getElementById("sources-list");
  let sources = await API.getAllSources();

  if (filterType && filterType !== "all") {
    sources = sources.filter((s) => s.source_type === filterType);
  }

  const grouped = {};
  for (const s of sources) {
    const t = s.source_type;
    if (!grouped[t]) grouped[t] = [];
    grouped[t].push(s);
  }

  let html = "";
  for (const type of TYPE_ORDER) {
    const group = grouped[type];
    if (!group || !group.length) continue;
    group.sort((a, b) => (b.year || 0) - (a.year || 0));

    html += `<div class="source-group">`;
    html += `<div class="source-group-heading">${TYPE_LABELS[type] || type} <span class="source-group-count">(${group.length})</span></div>`;
    for (const src of group) {
      const voices = await API.getVoicesForSource(src.id);
      html += `<div class="source-explorer-card">`;
      if (src.url) {
        html += `<a class="source-explorer-link" href="${esc(src.url)}" target="_blank" rel="noopener">`;
      }
      html += `<div class="source-explorer-header">`;
      html += `<span class="source-type-badge">${TYPE_LABELS[src.source_type] || src.source_type}</span>`;
      if (src.year) html += `<span class="source-year">${src.year}</span>`;
      if (src.url) html += `<span class="source-link-icon">&#8599;</span>`;
      html += `</div>`;
      html += `<div class="source-explorer-title">${esc(src.title)}</div>`;
      if (src.author) html += `<div class="source-explorer-author">${esc(src.author)}</div>`;
      if (src.reliability_note) html += `<div class="source-explorer-reliability">${esc(src.reliability_note)}</div>`;
      if (src.url) html += `</a>`;
      if (voices.length) {
        html += `<div class="source-explorer-voices">`;
        html += `<span class="source-voices-label">Referenced by:</span> `;
        html += voices.map((v) => `<span class="source-voice-link" data-voice-id="${v.id}">${esc(v.name)}</span>`).join(", ");
        html += `</div>`;
      }
      html += `</div>`;
    }
    html += `</div>`;
  }

  container.innerHTML = html;
}

export function initSourcesExplorer(onVoiceNavigate) {
  const overlay = document.getElementById("sources-overlay");

  document.getElementById("sources-close").addEventListener("click", closeSourcesExplorer);

  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) closeSourcesExplorer();
  });

  const filterContainer = document.getElementById("sources-type-filters");
  const allBtn = document.createElement("button");
  allBtn.className = "filter-btn active";
  allBtn.dataset.sourceType = "all";
  allBtn.textContent = "All";
  filterContainer.appendChild(allBtn);

  for (const type of TYPE_ORDER) {
    const btn = document.createElement("button");
    btn.className = "filter-btn";
    btn.dataset.sourceType = type;
    btn.textContent = TYPE_LABELS[type] || type;
    filterContainer.appendChild(btn);
  }

  filterContainer.addEventListener("click", async (e) => {
    const btn = e.target.closest(".filter-btn");
    if (!btn) return;
    filterContainer.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    await renderSources(btn.dataset.sourceType);
  });

  overlay.addEventListener("click", (e) => {
    const voiceLink = e.target.closest(".source-voice-link");
    if (voiceLink) {
      const vid = voiceLink.dataset.voiceId;
      if (vid && onVoiceNavigate) {
        closeSourcesExplorer();
        onVoiceNavigate(vid);
      }
    }
  });

  const searchInput = document.getElementById("sources-search");
  let debounce = null;
  searchInput.addEventListener("input", () => {
    clearTimeout(debounce);
    debounce = setTimeout(() => {
      const q = searchInput.value.toLowerCase().trim();
      const cards = document.querySelectorAll(".source-explorer-card");
      cards.forEach((card) => {
        const text = card.textContent.toLowerCase();
        card.style.display = q && !text.includes(q) ? "none" : "";
      });
      const groups = document.querySelectorAll(".source-group");
      groups.forEach((group) => {
        const visible = group.querySelectorAll('.source-explorer-card[style=""], .source-explorer-card:not([style])');
        const hidden = group.querySelectorAll('.source-explorer-card[style*="none"]');
        group.style.display = visible.length === 0 && hidden.length > 0 ? "none" : "";
      });
    }, 150);
  });
}

function esc(s) {
  if (!s) return "";
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
