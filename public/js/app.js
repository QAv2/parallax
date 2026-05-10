import API from "./api.js";
import { initGraph, setOnNodeClick, updateFilters, focusNode } from "./graph.js";
import { showVoice, hideVoice } from "./voice-profile.js";
import { initSearch } from "./search.js";
import { initSourcesExplorer, toggleSourcesExplorer } from "./sources-explorer.js";

const FRAMES = [
  "threat", "consciousness", "scientific", "spiritual", "whistleblower",
  "ancient", "breakaway", "debunk", "controlled_disclosure",
  "spiritual_capture", "commercial",
];

async function init() {
  await API._load();

  // Build frame filter buttons
  const frameContainer = document.getElementById("frame-filters");
  const allBtn = document.createElement("button");
  allBtn.className = "filter-btn active";
  allBtn.dataset.frame = "all";
  allBtn.textContent = "All";
  frameContainer.appendChild(allBtn);

  for (const frame of FRAMES) {
    const btn = document.createElement("button");
    btn.className = "filter-btn";
    btn.dataset.frame = frame;
    btn.textContent = frame.replace(/_/g, " ");
    frameContainer.appendChild(btn);
  }

  // Graph
  const container = document.getElementById("graph-container");
  await initGraph(container);

  // Node click → voice panel
  function navigateToVoice(id) {
    showVoice(id, navigateToVoice);
    focusNode(id);
    history.replaceState(null, "", `#voice=${id}`);
  }

  setOnNodeClick(navigateToVoice);

  // Search
  initSearch(navigateToVoice);

  // Sources explorer
  initSourcesExplorer(navigateToVoice);
  document.getElementById("sources-btn").addEventListener("click", toggleSourcesExplorer);

  // Close panel
  document.getElementById("panel-close").addEventListener("click", () => {
    hideVoice();
    history.replaceState(null, "", "#");
  });

  // Frame filters
  frameContainer.addEventListener("click", (e) => {
    const btn = e.target.closest(".filter-btn");
    if (!btn) return;

    if (btn.dataset.frame === "all") {
      frameContainer.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      updateFilters({ frames: new Set() });
      return;
    }

    const allBtnEl = frameContainer.querySelector('[data-frame="all"]');
    allBtnEl.classList.remove("active");
    btn.classList.toggle("active");

    const active = new Set();
    frameContainer.querySelectorAll(".filter-btn.active").forEach((b) => {
      if (b.dataset.frame !== "all") active.add(b.dataset.frame);
    });

    if (active.size === 0) {
      allBtnEl.classList.add("active");
    }
    updateFilters({ frames: active });
  });

  // IC depth filters
  document.getElementById("tier-filters").addEventListener("click", (e) => {
    const btn = e.target.closest(".filter-btn");
    if (!btn) return;
    document.getElementById("tier-filters").querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    updateFilters({ depth: btn.dataset.depth });
  });

  // Evidence filters
  document.getElementById("evidence-filters").addEventListener("click", (e) => {
    const btn = e.target.closest(".filter-btn");
    if (!btn) return;
    document.getElementById("evidence-filters").querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    updateFilters({ evidence: btn.dataset.evidence });
  });

  // Hash routing
  const hash = location.hash;
  if (hash.startsWith("#voice=")) {
    const id = hash.replace("#voice=", "");
    navigateToVoice(id);
  }
}

init();
