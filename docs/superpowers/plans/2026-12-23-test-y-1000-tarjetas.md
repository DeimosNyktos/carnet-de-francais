# Test fiable y 1000 tarjetas: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Test de nivel mixto, audio en MP3 y 1000 tarjetas de palabras.

**Architecture:** La app sigue siendo estática: la lógica en `index.html`, el mazo pasa a `cards.js`. `tools/check.mjs` (Node, sin dependencias) es la única prueba: evalúa con `node:vm` el código marcado y el mazo.

**Tech Stack:** HTML/JS sin librerías, Node para comprobar, Python + Piper + ffmpeg para el audio.

**Spec:** `docs/superpowers/specs/2026-12-23-test-y-1000-tarjetas-design.md`

## Global Constraints
- Sin frameworks ni build; `index.html` sigue funcionando abierto como archivo.
- Textos de interfaz nuevos en ca, es y en, con `S(...)`.
- Las 89 tarjetas actuales conservan `fr` y `lvl` (el progreso se guarda por `fr`).
- MP3 mono 32 kbps. Datos de Lexique: atribución CC BY-SA 4.0.
- Rama `test-y-1000-tarjetas`; no hacer push. `carnet-de-francais.html` no se toca.

## Review Focus
- Audio sin conexión: el navegador pide audio por rangos (206), que no se puede cachear. Lo oído debe sonar sin red (Tarea 2).
- Progreso de quien ya usa la app: se mantiene (Tarea 3).
- Dos palabras francesas con la misma traducción: escribir la "otra" no debe ser posible por ambigüedad (Tarea 4).
- Nivel sin suficientes tarjetas no cognadas o sin frase: el test no se cuelga (Tarea 1).
- Actualización desde la versión instalada: se ve el mazo nuevo, no el cacheado (Tarea 3).

---

### Task 1: Test mixto

**Files:** Modify `index.html` (`startTest`…`testResult`, `exMcqRev`, `exType`). Create `tools/check.mjs`.

**Interfaces (Produces):** entre `// <test-rule>` y `// </test-rule>` en `index.html`, sin DOM:
- `const TEST_MODES = ['mcq','mcqRev','cloze','mcq','mcqRev']`
- `testVerdict(right:number, wrong:number): 'pass'|'fail'|'more'`
- `isCognate(fr:string, tx:string): boolean` — sin artículos (fr, ca, es, en) ni acentos, `distancia/longitud mayor <= 0.25`
- `testPool(cards, lvl, mode, used:Set, lang): card[]` — solo `vocab`/`verb`; `cloze` exige `ex`; quita cognadas, y si no queda ninguna las admite

- [ ] Crear la rama.
- [ ] Escribir en `tools/check.mjs` las aserciones: `testVerdict(4,0)==='pass'`, `(4,1)==='pass'`, `(3,2)==='fail'`, `(0,2)==='fail'`, `(3,1)==='more'`; `isCognate('la table','the table')`, `isCognate('la musique','la música')`, `!isCognate('le chien','el perro')`; `testPool` con un mazo solo de cognadas devuelve no vacío; `cloze` nunca devuelve cartas sin `ex`.
- [ ] `node tools/check.mjs` → falla (no existen).
- [ ] Implementar las funciones; `test = {lvl, right, wrong, asked, used}`; modo = `TEST_MODES[right+wrong]`. `exMcqRev` y `exType` aceptan `o.extras === false` (sin audio ni extras), como `exMcq`.
- [ ] En preguntas de opciones, botón `t('dontknow')` que desactiva las opciones y cuenta fallo (`cloze` ya lo trae).
- [ ] `node tools/check.mjs` → `OK`. En el navegador (`python -m http.server 8000`): hacer el test acertando, fallando y con "No lo sé", en 375 px de ancho; sin errores de consola.
- [ ] Commit.

### Task 2: MP3 y caché

**Files:** Modify `audioName` en `index.html`, `tools/generate_audio.py`, `sw.js`, `README.md`. Convert `audio/*.wav` → `audio/*.mp3`; delete `audio/index.json`.

**Interfaces (Produces):** `audioName(text)` devuelve `<fnv1a>.mp3`.

- [ ] `check.mjs`: con `--audio`, cada texto de `tools/texts.json` tiene `audio/<hash>.mp3`. Ejecutar → falla.
- [ ] Convertir: `for f in audio/*.wav; do ffmpeg -loglevel error -i "$f" -ac 1 -b:a 32k "${f%.wav}.mp3" && rm "$f"; done`
- [ ] Generador: WAV temporal → ffmpeg → MP3; deja de escribir `index.json`.
- [ ] `sw.js`: `carnet-fr-v3`, sin precarga de audio. Para `/audio/`: caché primero; si falta, `fetch(url.href)` sin cabecera `Range` y guardar solo si `status === 200`.
- [ ] `node tools/check.mjs --audio` → `OK`. Navegador: reproducir un audio, parar el servidor, reproducirlo otra vez → suena.
- [ ] Commit.

### Task 3: Mazo a `cards.js` y candidatas

**Files:** Create `cards.js`, `tools/candidates.py`, `docs/frances-candidatas.csv`. Modify `index.html`, `sw.js`, `tools/check.mjs`.

**Interfaces (Produces):**
- `cards.js`: `BASE`, `exo`, `V`, `B`, `P`, `N`, `IDIOM` y todas las tarjetas; se carga antes del script principal. Verbos nuevos: `B(lvl, infinitivo, infinitivo, null, ca, es, en, ex)`.
- CSV: `rango,lema,categoria,genero,nivel` (nivel 0–5).

- [ ] `check.mjs`: cargar `cards.js`; `fr` únicos; ca/es/en no vacíos; las 89 de `git show e43e5c8:index.html` siguen con su `lvl`. Ejecutar → falla.
- [ ] Mover el mazo; en `sw.js` añadir `./cards.js` a `ASSETS` y servir `.js` con red primero.
- [ ] Comprobar que `conjTable` y el botón de conjugación toleran `tn === null` y verbos sin entrada en `CONJ`.
- [ ] `candidates.py <Lexique383.zip>`: ranking de `docs/frances-1000-palabras.md`, sin `ART`, `ONO`, formas acabadas en apóstrofo ni lemas que ya tienen tarjeta; completa hasta 1000 contando las de palabra actuales; reparte para que cada nivel quede en 166–167.
- [ ] `node tools/check.mjs` → `OK`; la app abre como archivo. Commit.

### Task 4: Escribir las tarjetas

**Files:** Modify `cards.js`, `tools/texts.json`, `tools/check.mjs`, `README.md`; create `audio/*.mp3`.

- [ ] `check.mjs`: toda tarjeta `vocab`/`verb` tiene frase con exactamente un `[objetivo]` y sus tres traducciones; los sustantivos nuevos llevan artículo y género; ninguna traducción `es`, `ca` o `en` se repite entre tarjetas de palabra (desambiguar con paréntesis). Con `--full`: 1000 tarjetas de palabra, 166–167 por nivel. `--full` falla.
- [ ] Un lote y un commit por nivel, A1 → C2, desde las candidatas; `node tools/check.mjs` → `OK` tras cada uno. Tras A1, el usuario revisa una muestra antes de seguir.
- [ ] `node tools/check.mjs --full` → `OK`.
- [ ] Pedir permiso para instalar `piper-tts` (entorno virtual en una carpeta temporal) y descargar la voz `fr_FR-siwis-medium`. Añadir los textos nuevos a `texts.json` y generar.
- [ ] `node tools/check.mjs --full --audio` → `OK`; `du -sh audio` cerca de 10 MB.
- [ ] README (número de tarjetas, MP3, caché, `cards.js`, atribución Lexique). Navegador: estudiar, estadísticas y cambio de idioma con el mazo completo. Commit.
