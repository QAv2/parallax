#!/usr/bin/env node
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SCHEMAS = join(ROOT, "schemas");
const DATA = join(ROOT, "data");

const C = {
  red: (s) => `\x1b[31m${s}\x1b[0m`,
  green: (s) => `\x1b[32m${s}\x1b[0m`,
  yellow: (s) => `\x1b[33m${s}\x1b[0m`,
  dim: (s) => `\x1b[2m${s}\x1b[0m`,
  bold: (s) => `\x1b[1m${s}\x1b[0m`,
};

const errors = [];
const warnings = [];

function loadJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function validate(value, schema, path, root = schema) {
  const out = [];

  if (schema.$ref) {
    const refPath = schema.$ref.replace(/^#\//, "").split("/");
    let target = root;
    for (const part of refPath) target = target[part];
    return validate(value, target, path, root);
  }

  if (schema.type) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    const actual =
      value === null ? "null" : Array.isArray(value) ? "array" :
      typeof value === "number" && Number.isInteger(value) && types.includes("integer") ? "integer" : typeof value;
    if (!types.includes(actual)) {
      out.push(`${path}: expected ${types.join("|")}, got ${actual}`);
      return out;
    }
  }

  if (value === null) return out;

  if (typeof value === "string") {
    if (schema.enum && !schema.enum.includes(value)) {
      out.push(`${path}: '${value}' not in enum [${schema.enum.join(", ")}]`);
    }
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) {
      out.push(`${path}: '${value}' fails pattern /${schema.pattern}/`);
    }
    if (schema.format === "date" && !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      out.push(`${path}: '${value}' not ISO date YYYY-MM-DD`);
    }
  }

  if (Array.isArray(value)) {
    if (typeof schema.minItems === "number" && value.length < schema.minItems) {
      out.push(`${path}: minItems=${schema.minItems}, got ${value.length}`);
    }
    if (schema.items) {
      value.forEach((v, i) => {
        out.push(...validate(v, schema.items, `${path}[${i}]`, root));
      });
    }
  }

  if (value && typeof value === "object" && !Array.isArray(value)) {
    if (schema.required) {
      for (const r of schema.required) {
        if (!(r in value)) out.push(`${path}: missing required '${r}'`);
      }
    }
    if (schema.properties) {
      for (const [k, v] of Object.entries(value)) {
        if (schema.properties[k]) {
          out.push(...validate(v, schema.properties[k], `${path}.${k}`, root));
        } else if (schema.additionalProperties === false) {
          out.push(`${path}: unknown property '${k}'`);
        }
      }
    }
  }

  return out;
}

// ---- Load schemas ----

const voiceSchema = loadJson(join(SCHEMAS, "voice.schema.json"));
const connectionSchema = loadJson(join(SCHEMAS, "connection.schema.json"));
const sourceSchema = loadJson(join(SCHEMAS, "source.schema.json"));
let countrySchema;
try { countrySchema = loadJson(join(SCHEMAS, "country.schema.json")); } catch { countrySchema = null; }

console.log(C.bold("Parallax validator"));
console.log(C.dim(`root: ${ROOT}\n`));

// ---- Validate voices ----

const voicesDir = join(DATA, "voices");
const voiceFiles = readdirSync(voicesDir).filter((f) => f.endsWith(".json"));
const allVoiceIds = new Set();

console.log(C.bold(`voices/  (${voiceFiles.length} files)`));
for (const f of voiceFiles) {
  const before = errors.length;
  const voice = loadJson(join(voicesDir, f));
  allVoiceIds.add(voice.id);
  if (f !== `${voice.id}.json`) {
    errors.push(`voices/${f}: filename does not match id '${voice.id}'`);
  }
  const errs = validate(voice, voiceSchema, `voices/${f}`);
  errs.forEach((e) => errors.push(e));
  if (errors.length > before) {
    console.log(`  ${C.red("FAIL")} ${f}`);
  }
}
if (voiceFiles.length) console.log(C.green(`  ${voiceFiles.length} voices ok`));

// ---- Validate countries ----

let countries = [];
try {
  countries = loadJson(join(DATA, "countries.json"));
  if (countrySchema && countries.length) {
    const beforeCountry = errors.length;
    console.log(`${C.bold("countries.json")}  (${countries.length} entries)`);
    countries.forEach((c, i) => {
      const errs = validate(c, countrySchema, `countries[${i}]`);
      errs.forEach((e) => errors.push(e));
    });
    console.log(errors.length > beforeCountry ? C.red("  FAIL") : C.green("  ok"));
  }
} catch { /* countries.json not yet created */ }

// ---- Validate sources ----

const sources = loadJson(join(DATA, "sources.json"));
const allSourceIds = new Set();
const beforeSrc = errors.length;

console.log(`${C.bold("sources.json")}  (${sources.length} entries)`);
sources.forEach((s, i) => {
  allSourceIds.add(s.id);
  const errs = validate(s, sourceSchema, `sources[${i}]`);
  errs.forEach((e) => errors.push(e));
});
console.log(errors.length > beforeSrc ? C.red("  FAIL") : C.green("  ok"));

// ---- Validate connections ----

const connections = loadJson(join(DATA, "connections.json"));
const beforeConn = errors.length;

console.log(`${C.bold("connections.json")}  (${connections.length} entries)`);
connections.forEach((c, i) => {
  const errs = validate(c, connectionSchema, `connections[${i}]`);
  errs.forEach((e) => errors.push(e));
});
console.log(errors.length > beforeConn ? C.red("  FAIL") : C.green("  ok"));

// ---- Cross-reference checks ----

console.log(`\n${C.bold("Cross-references")}`);

for (const f of voiceFiles) {
  const voice = loadJson(join(voicesDir, f));
  for (const sid of voice.source_ids || []) {
    if (!allSourceIds.has(sid)) {
      errors.push(`voices/${f}.source_ids: unknown source '${sid}'`);
    }
  }
  for (const claim of voice.claims || []) {
    for (const sid of claim.source_ids || []) {
      if (!allSourceIds.has(sid)) {
        errors.push(`voices/${f}.claims: unknown source '${sid}'`);
      }
    }
  }
}

for (const c of connections) {
  if (c.source_type === "voice" && !allVoiceIds.has(c.source_id)) {
    warnings.push(`connections[${c.id}].source_id: unknown voice '${c.source_id}'`);
  }
  if (c.target_type === "voice" && !allVoiceIds.has(c.target_id)) {
    warnings.push(`connections[${c.id}].target_id: unknown voice '${c.target_id}'`);
  }
  for (const sid of c.source_ids || []) {
    if (!allSourceIds.has(sid)) {
      warnings.push(`connections[${c.id}].source_ids: unknown source '${sid}'`);
    }
  }
}

// orphan check
for (const s of sources) {
  let referenced = false;
  for (const f of voiceFiles) {
    const voice = loadJson(join(voicesDir, f));
    if ((voice.source_ids || []).includes(s.id)) { referenced = true; break; }
    for (const claim of voice.claims || []) {
      if ((claim.source_ids || []).includes(s.id)) { referenced = true; break; }
    }
    if (referenced) break;
  }
  if (!referenced) {
    for (const c of connections) {
      if ((c.source_ids || []).includes(s.id)) { referenced = true; break; }
    }
  }
  if (!referenced) {
    warnings.push(`sources[${s.id}]: not referenced by any voice or connection`);
  }
}

// ---- Report ----

console.log("");
if (warnings.length) {
  console.log(C.yellow(C.bold(`${warnings.length} warning${warnings.length === 1 ? "" : "s"}:`)));
  warnings.forEach((w) => console.log(C.yellow(`  ! ${w}`)));
  console.log("");
}

if (errors.length) {
  console.log(C.red(C.bold(`${errors.length} error${errors.length === 1 ? "" : "s"}:`)));
  errors.forEach((e) => console.log(C.red(`  ✗ ${e}`)));
  process.exit(1);
}

const total = voiceFiles.length + sources.length + connections.length;
console.log(C.green(C.bold(`All checks passed. (${total} entities)`)));
