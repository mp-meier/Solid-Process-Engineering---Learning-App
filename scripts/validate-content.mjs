#!/usr/bin/env node
// Prüft alle Fragen in content/questions/*.json gegen das JSON-Schema
// und führt Querprüfungen durch, die das Schema nicht ausdrücken kann.
// Exit-Code 1 bei Fehlern (CI schlägt fehl), Warnungen brechen nicht ab.

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import katex from 'katex';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const contentDir = join(root, 'content');
const questionsDir = join(contentDir, 'questions');

const errors = [];
const warnings = [];
const err = (where, msg) => errors.push(`${where}: ${msg}`);
const warn = (where, msg) => warnings.push(`${where}: ${msg}`);

const readJson = (path) => {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (e) {
    err(path.replace(root + '/', ''), `kein gültiges JSON (${e.message})`);
    return undefined;
  }
};

// --- Schema laden ---
const schema = readJson(join(contentDir, 'schema', 'question.schema.json'));
const ajv = new Ajv2020({ allErrors: true, strict: true, strictTypes: false });
const validate = ajv.compile(schema);

// --- Module aus topics.json ---
const topics = readJson(join(contentDir, 'topics.json')) ?? [];
const moduleIds = new Set();
for (const t of topics) {
  if (!/^[A-Z]$/.test(t.id ?? '') || typeof t.title !== 'string' || !['available', 'planned'].includes(t.status)) {
    err('content/topics.json', `ungültiger Eintrag ${JSON.stringify(t)}`);
  }
  if (moduleIds.has(t.id)) err('content/topics.json', `Modul ${t.id} doppelt`);
  moduleIds.add(t.id);
}

// --- Anker im Lernblatt ---
const lernblatt = readFileSync(join(root, 'lernblatt', 'index.html'), 'utf8');
const anchors = new Set([...lernblatt.matchAll(/\sid="([a-z][0-9]{2})"/g)].map((m) => m[1]));

// --- KaTeX-Prüfung ---
function checkTex(where, tex) {
  try {
    katex.renderToString(tex, { throwOnError: true, strict: 'ignore' });
  } catch (e) {
    err(where, `KaTeX-Fehler in „${tex}“: ${e.message}`);
  }
}

/** Extrahiert $…$ bzw. $$…$$ aus Fließtext und prüft jedes Stück. */
function checkText(where, text) {
  if (typeof text !== 'string') return;
  const stripped = text.replace(/\\\$/g, '');
  const re = /\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g;
  let rest = stripped;
  for (const m of stripped.matchAll(re)) {
    checkTex(where, m[1] ?? m[2]);
    rest = rest.replace(m[0], '');
  }
  if (rest.includes('$')) err(where, `ungepaartes $ in „${text}“`);
}

// --- Fragen prüfen ---
const seenIds = new Map();
const files = existsSync(questionsDir) ? readdirSync(questionsDir).filter((f) => f.endsWith('.json')).sort() : [];
let count = 0;

for (const file of files) {
  const rel = `content/questions/${file}`;
  const fileModule = basename(file, '.json');
  if (!moduleIds.has(fileModule)) err(rel, `Dateiname muss einem Modul aus topics.json entsprechen (z. B. A.json)`);
  const data = readJson(join(questionsDir, file));
  if (data === undefined) continue;
  if (!Array.isArray(data)) {
    err(rel, 'die Datei muss ein Array von Fragen enthalten');
    continue;
  }

  data.forEach((q, i) => {
    count++;
    const where = `${rel} [${i}] ${q?.id ?? '(ohne id)'}`;
    if (!validate(q)) {
      for (const e of validate.errors ?? []) {
        err(where, `${e.instancePath || '(Wurzel)'} ${e.message}${e.params?.unevaluatedProperty ? ` („${e.params.unevaluatedProperty}“)` : ''}`);
      }
      return;
    }

    if (seenIds.has(q.id)) err(where, `ID doppelt (auch in ${seenIds.get(q.id)})`);
    seenIds.set(q.id, rel);

    if (q.module !== fileModule) err(where, `module „${q.module}“ passt nicht zur Datei ${file}`);
    if (!q.id.startsWith(q.module)) err(where, `ID muss mit dem Modulbuchstaben ${q.module} beginnen`);
    if (q.section_ref[0] !== q.module.toLowerCase()) warn(where, `section_ref ${q.section_ref} liegt nicht in Modul ${q.module}`);
    if (q.id.slice(0, 3).toLowerCase() !== q.section_ref) warn(where, `ID-Präfix ${q.id.slice(0, 3)} passt nicht zu section_ref ${q.section_ref}`);
    if (!anchors.has(q.section_ref)) err(where, `section_ref „${q.section_ref}“ existiert nicht als Anker in lernblatt/index.html`);

    checkText(`${where} prompt`, q.prompt);
    checkText(`${where} explanation`, q.explanation);

    switch (q.type) {
      case 'mc': {
        const ids = q.options.map((o) => o.id);
        if (new Set(ids).size !== ids.length) err(where, 'Options-IDs sind nicht eindeutig');
        const nCorrect = q.options.filter((o) => o.correct).length;
        if (nCorrect === 0) err(where, 'keine Option ist richtig');
        if (!q.multi && nCorrect !== 1) err(where, `multi=false, aber ${nCorrect} Optionen sind richtig`);
        q.options.forEach((o) => checkText(`${where} option ${o.id}`, o.text));
        break;
      }
      case 'cloze_formula': {
        const inTemplate = [...q.template.matchAll(/\{\{(\d+)\}\}/g)].map((m) => m[1]);
        const gapKeys = Object.keys(q.gaps);
        for (const k of inTemplate) if (!gapKeys.includes(k)) err(where, `Lücke {{${k}}} hat keinen Eintrag in gaps`);
        for (const k of gapKeys) if (!inTemplate.includes(k)) err(where, `gaps.${k} kommt im Template nicht vor`);
        if (new Set(inTemplate).size !== inTemplate.length) err(where, 'eine Lücke kommt im Template mehrfach vor');
        const filled = q.template.replace(/\{\{(\d+)\}\}/g, (_, k) => `{${q.gaps[k] ?? '?'}}`);
        checkTex(`${where} template`, filled);
        const gapValues = new Set(Object.values(q.gaps));
        for (const d of q.distractors) {
          if (gapValues.has(d)) err(where, `Distraktor „${d}“ ist zugleich eine richtige Lösung`);
          checkTex(`${where} distractor`, d);
        }
        break;
      }
      case 'oral':
        q.key_points.forEach((p, j) => checkText(`${where} key_points[${j}]`, p));
        checkText(`${where} model_answer`, q.model_answer);
        (q.followups ?? []).forEach((p, j) => checkText(`${where} followups[${j}]`, p));
        break;
      case 'match':
        q.pairs.forEach((p, j) => {
          checkText(`${where} pairs[${j}].left`, p.left);
          checkText(`${where} pairs[${j}].right`, p.right);
        });
        break;
      case 'order':
        q.steps.forEach((s, j) => checkText(`${where} steps[${j}]`, s));
        if (new Set(q.steps).size !== q.steps.length) err(where, 'Schritte sind nicht eindeutig');
        break;
      case 'numeric':
        q.solution_steps.forEach((s, j) => checkText(`${where} solution_steps[${j}]`, s));
        break;
      case 'graph': {
        const svgPath = join(contentDir, q.svg);
        if (!existsSync(svgPath)) {
          err(where, `SVG ${q.svg} fehlt in content/`);
        } else {
          const svg = readFileSync(svgPath, 'utf8');
          for (const h of q.hotspots) {
            if (!svg.includes(`data-hotspot="${h.id}"`)) err(where, `Hotspot „${h.id}“ fehlt im SVG (data-hotspot)`);
          }
        }
        if (!q.hotspots.some((h) => h.correct)) err(where, 'kein Hotspot ist richtig');
        break;
      }
    }
  });
}

for (const w of warnings) console.warn(`⚠  ${w}`);
if (errors.length) {
  for (const e of errors) console.error(`✗  ${e}`);
  console.error(`\n${errors.length} Fehler in ${count} Fragen.`);
  process.exit(1);
}
console.log(`✓  ${count} Fragen in ${files.length} Datei(en) gültig${warnings.length ? `, ${warnings.length} Warnung(en)` : ''}.`);
