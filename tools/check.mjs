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

/* ---------- conjugaciones ---------- */
const conjStart = html.indexOf('const PRON =');
const { conjOf, conjTable } = vm.runInNewContext(
  html.slice(conjStart, html.indexOf('/* ====', conjStart)) + ';({conjOf, conjTable})');
const infs = new Set(BASE.filter(c => c.cat === 'verb').map(c => c.inf));
for (const inf of infs) {
  const v = conjOf(inf);
  assert(v, `sin tabla de conjugación: ${inf}`);
  for (const [k, forms] of Object.entries(conjTable(v))) {
    assert.equal(forms.length, v.il ? 1 : 6, `${inf} ${k}`);
    for (const f of forms) assert(!/undefined|null|NaN/.test(f), `${inf}: ${f}`);
  }
}
for (const none of [undefined, '', 'bonjour']) assert(!conjOf(none), 'sin infinitivo no hay tabla');
// presente (je, il, nous, vous, ils) / participio / futuro (je) / imperfecto (nous); contrastado con Wikcionario
const GOLD = `
être: suis est sommes êtes sont / été / serai / étions
avoir: ai a avons avez ont / eu / aurai / avions
aller: vais va allons allez vont / allé / irai / allions
faire: fais fait faisons faites font / fait / ferai / faisions
dire: dis dit disons dites disent / dit / dirai / disions
pouvoir: peux peut pouvons pouvez peuvent / pu / pourrai / pouvions
vouloir: veux veut voulons voulez veulent / voulu / voudrai / voulions
valoir: vaux vaut valons valez valent / valu / vaudrai / valions
devoir: dois doit devons devez doivent / dû / devrai / devions
savoir: sais sait savons savez savent / su / saurai / savions
venir: viens vient venons venez viennent / venu / viendrai / venions
tenir: tiens tient tenons tenez tiennent / tenu / tiendrai / tenions
courir: cours court courons courez courent / couru / courrai / courions
mourir: meurs meurt mourons mourez meurent / mort / mourrai / mourions
partir: pars part partons partez partent / parti / partirai / partions
sortir: sors sort sortons sortez sortent / sorti / sortirai / sortions
sentir: sens sent sentons sentez sentent / senti / sentirai / sentions
mentir: mens ment mentons mentez mentent / menti / mentirai / mentions
dormir: dors dort dormons dormez dorment / dormi / dormirai / dormions
servir: sers sert servons servez servent / servi / servirai / servions
recevoir: reçois reçoit recevons recevez reçoivent / reçu / recevrai / recevions
apercevoir: aperçois aperçoit apercevons apercevez aperçoivent / aperçu / apercevrai / apercevions
voir: vois voit voyons voyez voient / vu / verrai / voyions
prévoir: prévois prévoit prévoyons prévoyez prévoient / prévu / prévoirai / prévoyions
asseoir: assieds assied asseyons asseyez asseyent / assis / assiérai / asseyions
prendre: prends prend prenons prenez prennent / pris / prendrai / prenions
mettre: mets met mettons mettez mettent / mis / mettrai / mettions
battre: bats bat battons battez battent / battu / battrai / battions
foutre: fous fout foutons foutez foutent / foutu / foutrai / foutions
naître: nais naît naissons naissez naissent / né / naîtrai / naissions
connaître: connais connaît connaissons connaissez connaissent / connu / connaîtrai / connaissions
plaire: plais plaît plaisons plaisez plaisent / plu / plairai / plaisions
taire: tais tait taisons taisez taisent / tu / tairai / taisions
suivre: suis suit suivons suivez suivent / suivi / suivrai / suivions
vivre: vis vit vivons vivez vivent / vécu / vivrai / vivions
écrire: écris écrit écrivons écrivez écrivent / écrit / écrirai / écrivions
conduire: conduis conduit conduisons conduisez conduisent / conduit / conduirai / conduisions
lire: lis lit lisons lisez lisent / lu / lirai / lisions
rire: ris rit rions riez rient / ri / rirai / riions
suffire: suffis suffit suffisons suffisez suffisent / suffi / suffirai / suffisions
croire: crois croit croyons croyez croient / cru / croirai / croyions
boire: bois boit buvons buvez boivent / bu / boirai / buvions
craindre: crains craint craignons craignez craignent / craint / craindrai / craignions
atteindre: atteins atteint atteignons atteignez atteignent / atteint / atteindrai / atteignions
rejoindre: rejoins rejoint rejoignons rejoignez rejoignent / rejoint / rejoindrai / rejoignions
ouvrir: ouvre ouvre ouvrons ouvrez ouvrent / ouvert / ouvrirai / ouvrions
souffrir: souffre souffre souffrons souffrez souffrent / souffert / souffrirai / souffrions
finir: finis finit finissons finissez finissent / fini / finirai / finissions
attendre: attends attend attendons attendez attendent / attendu / attendrai / attendions
perdre: perds perd perdons perdez perdent / perdu / perdrai / perdions
manger: mange mange mangeons mangez mangent / mangé / mangerai / mangions
commencer: commence commence commençons commencez commencent / commencé / commencerai / commencions
appeler: appelle appelle appelons appelez appellent / appelé / appellerai / appelions
jeter: jette jette jetons jetez jettent / jeté / jetterai / jetions
acheter: achète achète achetons achetez achètent / acheté / achèterai / achetions
lever: lève lève levons levez lèvent / levé / lèverai / levions
préférer: préfère préfère préférons préférez préfèrent / préféré / préférerai / préférions
protéger: protège protège protégeons protégez protègent / protégé / protégerai / protégions
inquiéter: inquiète inquiète inquiétons inquiétez inquiètent / inquiété / inquiéterai / inquiétions
élever: élève élève élevons élevez élèvent / élevé / élèverai / élevions
payer: paie paie payons payez paient / payé / paierai / payions
envoyer: envoie envoie envoyons envoyez envoient / envoyé / enverrai / envoyions
appuyer: appuie appuie appuyons appuyez appuient / appuyé / appuierai / appuyions
crier: crie crie crions criez crient / crié / crierai / criions
regretter: regrette regrette regrettons regrettez regrettent / regretté / regretterai / regrettions
`;
for (const line of GOLD.trim().split('\n')) {
  const [inf, want] = line.split(': '), v = conjOf(inf);
  assert.equal([v.p.filter((_, i) => i !== 1).join(' '), v.pp, v.fs + 'ai', (v.isN || v.is) + 'ions'].join(' / '), want, inf);
}
const row = (inf, k, i) => conjTable(conjOf(inf))[k][i];
assert.equal(row('falloir', 'pres', 0), 'il faut');
assert.equal(row("s'en aller", 'pres', 0), "je m'en vais");
assert.equal(row("s'en aller", 'pc', 5), "ils/elles s'en sont allé");
assert.equal(row("s'attendre à", 'pres', 1), "tu t'attends à");
assert.equal(row('se rendre compte', 'pc', 0), 'je me suis rendu compte');
assert.equal(row('se taire', 'imp', 3), 'nous nous taisions');
const etre = [...infs].filter(i => conjOf(i).aux === 'être' && !conjOf(i).refl);
assert.equal(etre.sort().join(' '), 'aller apparaître arriver descendre devenir entrer monter mourir naître partir parvenir passer remonter rentrer rester retourner revenir sortir tomber venir');
console.log(`OK conjugaciones (${infs.size})`);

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

/* ---------- fallos del QA ---------- */
const fnSrc = name => new RegExp(`function ${name}\\([\\s\\S]*?\\r?\\n}`).exec(html)[0];

const parseCSV = vm.runInNewContext(fnSrc('parseCSV') + ';parseCSV');
const csv = s => JSON.stringify(parseCSV(s));
assert.equal(csv('es;A1;vocab;le loup;el lobo, feroz'), '[["es","A1","vocab","le loup","el lobo, feroz"]]', 'CSV con punto y coma');
assert.equal(csv('es,A1,vocab,le loup,"el lobo; feroz"'), '[["es","A1","vocab","le loup","el lobo; feroz"]]', 'CSV con comas');

const own = { BASE: [], state: { custom: [] } };
const upsert = vm.runInNewContext(fnSrc('upsertCustom') + ';upsertCustom', own);
upsert({ lang: 'es', lvl: 0, cat: 'vocab', fr: 'le loup', tx: 'el lobo' });
upsert({ lang: 'es', lvl: 3, cat: 'phrase', fr: 'le loup', tx: 'el lobo' });
assert.equal(`${own.state.custom[0].lvl} ${own.state.custom[0].cat}`, '3 phrase', 'volver a añadir cambia nivel y categoría');
upsert({ lang: 'ca', fr: 'le loup', tx: 'el llop' });
assert.equal(`${own.state.custom[0].lvl} ${own.state.custom[0].cat}`, '3 phrase', 'sin nivel ni categoría se conservan');

const nodes = {};
const $ = id => nodes[id] ||= { style: {}, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } };
vm.runInNewContext(fnSrc('updateHud') + ';updateHud()', { $, t: k => k, state: { level: 4, goal: 20 }, LEVELS: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'],
  dayStreak: () => 0, progress: () => ({ m: 0, n: 1 }), today: () => ({ n: 0 }), correct: 0, answered: 0, streak: 0, hardPool: null });
assert.equal(nodes.levelBadge.attrs['aria-label'], 'level C1', 'la etiqueta del nivel debe seguir al nivel');

assert.doesNotThrow(() => vm.runInNewContext(fnSrc('renderCard') + ';renderCard()',
  { $: () => ({ hidden: true }) }), 'con la pantalla de estudio oculta no se pinta ni suena nada');

// sw.js: una respuesta de error no se guarda ni sustituye a la copia buena
async function swFetch(url, mode, res, cached) {
  const on = {}, puts = [];
  vm.runInNewContext(readFileSync(new URL('sw.js', root), 'utf8'), {
    URL, Response, location: { origin: 'https://x.test' },
    self: { addEventListener: (k, f) => on[k] = f },
    caches: { open: async () => ({ put: async k => puts.push(k) }), match: async () => cached },
    fetch: async () => res,
  });
  let out;
  on.fetch({ request: { method: 'GET', url, mode }, respondWith: p => out = p });
  const got = await out;
  await new Promise(r => setTimeout(r));
  return { got, puts: puts.length };
}
const bad = { ok: false, status: 503, type: 'basic', clone() { return this; } };
const good = { ok: true, status: 200, type: 'basic', clone() { return this; } };
for (const [url, mode] of [['https://x.test/index.html', 'navigate'], ['https://x.test/icon-192.png', 'no-cors']]) {
  assert.equal((await swFetch(url, mode, bad)).puts, 0, `no se guarda un error: ${url}`);
  assert.equal((await swFetch(url, mode, good)).puts, 1, `sí se guarda lo correcto: ${url}`);
}
assert.equal((await swFetch('https://x.test/index.html', 'navigate', bad, good)).got, good, 'ante un error se sirve la copia');
const opaque = { ok: false, status: 0, type: 'opaque', clone() { return this; } };
assert.equal((await swFetch('https://fonts.googleapis.com/css2', 'no-cors', opaque)).puts, 1, 'las fuentes siguen guardándose');
console.log('OK QA');
