#!/usr/bin/env node
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DATA = join(ROOT, "data");
const OUT = join(ROOT, "public", "data");

mkdirSync(OUT, { recursive: true });

function loadJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

// ---- Load all voices ----

const voicesDir = join(DATA, "voices");
const voiceFiles = readdirSync(voicesDir).filter((f) => f.endsWith(".json"));
const voices = {};
for (const f of voiceFiles) {
  const v = loadJson(join(voicesDir, f));
  voices[v.id] = v;
}

const connections = loadJson(join(DATA, "connections.json"));
const sources = loadJson(join(DATA, "sources.json"));

let countries = [];
try { countries = loadJson(join(DATA, "countries.json")); } catch { /* not yet */ }

// ---- Build graph.json (nodes + edges for D3) ----

const nodes = Object.values(voices).map((v) => ({
  id: v.id,
  name: v.name,
  type: "voice",
  legitimacy_tier: v.legitimacy_tier,
  primary_frame: v.narrative_frames[0],
  frames: v.narrative_frames,
  ic_depth: v.ic_connection ? v.ic_connection.depth : "none_documented",
  capture_level: v.financial_interests ? v.financial_interests.capture_level : "none",
  photo: v.photo || null,
}));

const edges = connections.map((c) => ({
  id: c.id,
  source: c.source_id,
  target: c.target_id,
  source_type: c.source_type,
  target_type: c.target_type,
  relationship: c.relationship_type,
  evidence: c.evidence_tier,
  description: c.description || "",
}));

writeFileSync(join(OUT, "graph.json"), JSON.stringify({ nodes, edges }, null, 2));

// ---- Build voices.json (full data keyed by id) ----

writeFileSync(join(OUT, "voices.json"), JSON.stringify(voices, null, 2));

// ---- Build sources.json ----

writeFileSync(join(OUT, "sources.json"), JSON.stringify(sources, null, 2));

// ---- Build countries.json ----

if (countries.length) {
  writeFileSync(join(OUT, "countries.json"), JSON.stringify(countries, null, 2));
}

// ---- Build search index ----

const searchIndex = [
  ...Object.values(voices).map((v) => ({
    id: v.id,
    name: v.name,
    aliases: v.aliases || "",
    type: "voice",
    tier: v.legitimacy_tier,
    frames: v.narrative_frames.join(", "),
    bio: v.bio || "",
    claims: (v.claims || []).map((c) => `${c.claim} ${c.evidence_detail || ""}`).join(" "),
  })),
  ...countries.map((c) => ({
    id: c.id,
    name: c.name,
    aliases: "",
    type: "country",
    tier: c.disclosure_posture,
    frames: c.narrative_frame || "",
    bio: c.assessment ? c.assessment.summary : "",
  })),
];

writeFileSync(join(OUT, "search-index.json"), JSON.stringify(searchIndex, null, 2));

// ---- Build stats ----

const stats = {
  voices: Object.keys(voices).length,
  connections: connections.length,
  sources: sources.length,
  countries: countries.length,
  by_tier: {},
  by_frame: {},
  by_ic_depth: {},
  by_disclosure_posture: {},
};

for (const v of Object.values(voices)) {
  stats.by_tier[v.legitimacy_tier] = (stats.by_tier[v.legitimacy_tier] || 0) + 1;
  for (const f of v.narrative_frames) {
    stats.by_frame[f] = (stats.by_frame[f] || 0) + 1;
  }
  const depth = v.ic_connection ? v.ic_connection.depth : "none_documented";
  stats.by_ic_depth[depth] = (stats.by_ic_depth[depth] || 0) + 1;
}

for (const c of countries) {
  stats.by_disclosure_posture[c.disclosure_posture] = (stats.by_disclosure_posture[c.disclosure_posture] || 0) + 1;
}

writeFileSync(join(OUT, "stats.json"), JSON.stringify(stats, null, 2));

console.log(`Built: ${Object.keys(voices).length} voices, ${connections.length} connections, ${sources.length} sources, ${countries.length} countries`);
console.log(`Output: ${OUT}`);
