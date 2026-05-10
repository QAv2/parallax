const API = {
  _loaded: false,
  _voices: null,
  _graph: null,
  _sources: null,
  _searchIndex: null,
  _stats: null,

  async _load() {
    if (this._loaded) return;
    const [graph, voices, sources, searchIndex, stats] = await Promise.all([
      fetch("data/graph.json").then((r) => r.json()),
      fetch("data/voices.json").then((r) => r.json()),
      fetch("data/sources.json").then((r) => r.json()),
      fetch("data/search-index.json").then((r) => r.json()),
      fetch("data/stats.json").then((r) => r.json()),
    ]);
    this._graph = graph;
    this._voices = voices;
    this._sources = {};
    for (const s of sources) this._sources[s.id] = s;
    this._searchIndex = searchIndex;
    this._stats = stats;
    this._loaded = true;
  },

  async getGraph() {
    await this._load();
    return this._graph;
  },

  async getVoice(id) {
    await this._load();
    return this._voices[id] || null;
  },

  async getAllVoices() {
    await this._load();
    return this._voices;
  },

  async getSource(id) {
    await this._load();
    return this._sources[id] || null;
  },

  async getConnections(entityId) {
    await this._load();
    return this._graph.edges.filter(
      (e) => e.source === entityId || e.target === entityId ||
             (e.source && e.source.id === entityId) ||
             (e.target && e.target.id === entityId)
    );
  },

  async getAllSources() {
    await this._load();
    return Object.values(this._sources);
  },

  async getVoicesForSource(sourceId) {
    await this._load();
    const results = [];
    for (const v of Object.values(this._voices)) {
      if (v.source_ids && v.source_ids.includes(sourceId)) {
        results.push({ id: v.id, name: v.name, tier: v.legitimacy_tier });
        continue;
      }
      if (v.claims) {
        for (const c of v.claims) {
          if (c.source_ids && c.source_ids.includes(sourceId)) {
            results.push({ id: v.id, name: v.name, tier: v.legitimacy_tier });
            break;
          }
        }
      }
    }
    return results;
  },

  async search(query) {
    await this._load();
    const q = query.toLowerCase().trim();
    if (!q) return [];
    return this._searchIndex.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        (item.aliases && item.aliases.toLowerCase().includes(q)) ||
        item.bio.toLowerCase().includes(q) ||
        (item.claims && item.claims.toLowerCase().includes(q))
    );
  },

  async getStats() {
    await this._load();
    return this._stats;
  },
};

export default API;
