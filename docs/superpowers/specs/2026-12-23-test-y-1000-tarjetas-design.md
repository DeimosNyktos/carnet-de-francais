# Diseño: test de nivel más fiable y 1000 tarjetas

## Objetivo
Que el test sitúe mejor de A1 a C2 y que el mazo dé para estudiar de verdad, sin que la web se vuelva pesada.

## No entra
Ejercicios de escucha, exportar progreso, gramática, servidor o cuentas.

## Enfoques
**Test.** A: más estricto, solo reconocimiento. **B (elegido): mixto.** C: palabras inventadas, no comprueba el significado.

**Audio** (medido: 9,3 MB hoy, unos 104 MB con 1000 tarjetas en WAV).
- **MP3 32 kbps (propuesto):** unas 10 veces menos (muestra: 52,8 KB a 5,2 KB), unos 10 MB. Suena en cualquier navegador.
- Opus: algo más pequeño, con peor soporte en Safari antiguo.
- Solo voz del navegador: 0 MB, pero suena distinto en cada equipo y a veces no hay voz francesa.

## Test
- Por nivel: 2 preguntas francés a tu idioma, 2 de tu idioma a francés y 1 de completar la frase escribiendo.
- Se pasa con 4 aciertos; con 2 fallos termina.
- Botón "No lo sé", que cuenta como fallo.
- Máximo 30 preguntas. Adivinando, se supera un nivel menos del 2 % de las veces.
- Criterio propio: el test evita palabras casi idénticas a su traducción.
- Mide vocabulario, no el nivel MCER completo.

## Tarjetas
- 1000 tarjetas de palabras, con ca, es, en, frase de ejemplo y audio. Las expresiones actuales se conservan aparte.
- Base: `docs/frances-1000-palabras.csv`. Se descartan artículos, formas elididas y onomatopeyas, y se completa con las siguientes de Lexique.
- Nivel por frecuencia, unas 167 por nivel. Es una aproximación, no un nivel oficial.
- Las 89 actuales mantienen su texto francés y nivel, para no perder el progreso.
- Los datos derivados de Lexique llevan atribución CC BY-SA 4.0.
- Criterio propio: pasan de `index.html` a `cards.js` (sigue funcionando al abrir el archivo).
- Consecuencia: subir de nivel (80 % dominado) exigirá unas 134 tarjetas en vez de 13.

## Audio y sin conexión
- `tools/generate_audio.py` genera con Piper y convierte a MP3 con ffmpeg (ya instalado). Piper hay que instalarlo.
- El audio deja de descargarse entero al instalar: se guarda al reproducirlo. Sin conexión solo suena lo ya escuchado.

## Orden y comprobación
1. Test, con una comprobación de la regla de aprobado.
2. MP3 y caché.
3. Tarjetas, nivel a nivel. Un script comprueba que no haya duplicados ni falten traducciones o audios.

Las traducciones y frases las escribo yo y no tendrán revisión nativa: conviene que revises una muestra de cada nivel.
