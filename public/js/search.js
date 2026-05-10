import API from "./api.js";

let onSelect = null;

export function initSearch(onSelectCallback) {
  onSelect = onSelectCallback;
  const input = document.getElementById("search-input");
  const results = document.getElementById("search-results");

  let debounce = null;
  input.addEventListener("input", () => {
    clearTimeout(debounce);
    debounce = setTimeout(async () => {
      const q = input.value.trim();
      if (q.length < 2) {
        results.classList.add("hidden");
        return;
      }
      const matches = await API.search(q);
      if (!matches.length) {
        results.classList.add("hidden");
        return;
      }
      results.innerHTML = matches.slice(0, 8).map((m) =>
        `<div class="search-item" data-id="${m.id}">
          <span class="name">${esc(m.name)}</span>
          <span class="tier">${m.tier.replace(/_/g, " ")}</span>
        </div>`
      ).join("");
      results.classList.remove("hidden");

      results.querySelectorAll(".search-item").forEach((el) => {
        el.addEventListener("click", () => {
          const id = el.dataset.id;
          input.value = "";
          results.classList.add("hidden");
          if (onSelect) onSelect(id);
        });
      });
    }, 200);
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest("#search-container")) {
      results.classList.add("hidden");
    }
  });

  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      input.value = "";
      results.classList.add("hidden");
    }
  });
}

function esc(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
