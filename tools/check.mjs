// Comprobaciones sin dependencias: node tools/check.mjs [--audio]
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';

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
