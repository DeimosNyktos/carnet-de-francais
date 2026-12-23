// Comprobaciones sin dependencias: node tools/check.mjs [--audio]
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';
import { execSync } from 'node:child_process';

const root = new URL('../', import.meta.url);
const html = readFileSync(new URL('index.html', root), 'utf8');

/* ---------- regla del test ---------- */
const rule = /\/\/ <test-rule>\r?\n([\s\S]*?)\/\/ <\/test-rule>/.exec(html);
assert(rule, 'falta el bloque <test-rule> en index.html');
const { TEST_MODES, testVerdict, isCognate, testPool } =
  vm.runInNewContext(rule[1] + ';({TEST_MODES, testVerdict, isCognate, testPool})');

assert.equal(TEST_MODES.join(), 'mcq,mcqRev,cloze,mcq,mcqRev');
assert.equal(testVerdict(4, 0), 'pass');
assert.equal(testVerdict(4, 1), 'pass');
assert.equal(testVerdict(3, 2), 'fail');
assert.equal(testVerdict(0, 2), 'fail');
assert.equal(testVerdict(3, 1), 'more');
assert(isCognate('la table', 'the table'));
assert(isCognate('le moment', 'el momento'));
assert(!isCognate('le chien', 'el perro'));

const card = (fr, es, ex = null, cat = 'vocab') => ({ lvl: 0, cat, fr, t: { es }, ex });
const cognates = [card('la table', 'la tabla'), card('le moment', 'el momento')];
assert.equal(testPool(cognates, 0, 'mcq', new Set(), 'es').length, 2, 'solo cognadas: se admiten');
const mixed = [card('le chien', 'el perro', { f: '[chien]' }), card('le pain', 'el pan'),
  card('ça va ?', '¿qué tal?', null, 'phrase')];
assert.equal(testPool(mixed, 0, 'cloze', new Set(), 'es').map(c => c.fr).join(), 'le chien');
assert.equal(testPool(mixed, 0, 'mcq', new Set(['le chien']), 'es').map(c => c.fr).join(), 'le pain');

console.log('OK');

/* ---------- audio ---------- */
if (process.argv.includes('--audio')) {
  const texts = JSON.parse(readFileSync(new URL('tools/texts.json', root), 'utf8'));
  const name = s => { let h = 0x811c9dc5; for (const b of new TextEncoder().encode(s)) h = Math.imul(h ^ b, 0x01000193) >>> 0; return h.toString(16).padStart(8, '0'); };
  const missing = texts.filter(x => !existsSync(new URL(`audio/${name(x)}.mp3`, root)));
  assert.equal(missing.length, 0, `faltan ${missing.length} audios, p. ej. ${missing[0]}`);
  console.log(`OK audio (${texts.length})`);
}

/* ---------- mazo ---------- */
const deckOf = src => vm.runInNewContext(src + ';BASE');
const BASE = deckOf(readFileSync(new URL('cards.js', root), 'utf8'));
assert.equal(new Set(BASE.map(c => c.fr)).size, BASE.length, 'hay textos franceses repetidos');
for (const c of BASE) assert(c.t.ca && c.t.es && c.t.en, `falta traducción: ${c.fr}`);
const old = execSync('git show e43e5c8:index.html', { cwd: root, encoding: 'utf8' });
const oldDeck = deckOf(old.slice(old.indexOf('const LEVELS'), old.indexOf('const PRON =')));
assert.equal(oldDeck.length, 89);
const byFr = new Map(BASE.map(c => [c.fr, c]));
for (const c of oldDeck) assert.equal(byFr.get(c.fr)?.lvl, c.lvl, `se perdería el progreso de: ${c.fr}`);

const noteSrc = /function noteFor\(c\)\{[\s\S]*?\n\}/.exec(html)[0];
const noteFor = vm.runInNewContext(noteSrc + ';noteFor', { t: k => k, pickL: o => o || '' });
assert.equal(noteFor({ cat: 'vocab', g: '' }), '', 'un adjetivo no es un nombre femenino');
assert.equal(noteFor({ cat: 'verb', inf: 'manger', tn: null }), 'cat_verb');
console.log(`OK mazo (${BASE.length})`);

/* ---------- tarjetas de palabra ---------- */
const words = BASE.filter(c => c.cat !== 'phrase');
for (const c of words) {
  assert(c.ex && (c.ex.f.match(/\[[^\]]+\]/g) || []).length === 1, `la frase necesita un solo [objetivo]: ${c.fr}`);
  assert(c.ex.t.ca && c.ex.t.es && c.ex.t.en, `falta traducción de la frase: ${c.fr}`);
  if (c.g) assert(/^(le |la |l'|les |un |une )/.test(c.fr), `nombre sin artículo: ${c.fr}`);
}
for (const l of ['ca', 'es', 'en']) {
  const seen = new Map();
  for (const c of words) {
    assert(!seen.has(c.t[l]), `traducción ${l} repetida "${c.t[l]}": ${seen.get(c.t[l])} / ${c.fr}`);
    seen.set(c.t[l], c.fr);
  }
}
const perLevel = [0, 1, 2, 3, 4, 5].map(i => words.filter(c => c.lvl === i).length);
console.log(`OK tarjetas: ${words.length} de palabra, por nivel ${perLevel}`);
if (process.argv.includes('--full')) assert.deepEqual(perLevel, [167, 167, 167, 167, 166, 166]);

/* ---------- arreglos de la revisión ---------- */
const rebuildSrc = /function rebuildDeck\(\)\{[^\n]*(\n  [^\n]*)*?\n?\}/.exec(html)[0];
const ctx = { BASE: [{ fr: 'le chien' }], state: { custom: [{ fr: 'Le chien' }, { fr: 'le loup' }] } };
assert.equal(vm.runInNewContext(`let deck;${rebuildSrc};rebuildDeck();deck.map(c => c.fr).join()`, ctx), 'le chien,le loup',
  'una carta propia repetida no debe duplicar la del mazo');
assert(isCognate('le métro', 'el metro (medida)'), 'las aclaraciones entre paréntesis no cuentan');
assert(isCognate('la classe', 'la clase (grupo, aula)'));
assert(!isCognate('le chien', 'el perro, el can'));
assert(/AUDIO = 'carnet-audio'/.test(readFileSync(new URL('sw.js', root), 'utf8')), 'el audio necesita una caché que sobreviva a las versiones');
console.log('OK revisión');
