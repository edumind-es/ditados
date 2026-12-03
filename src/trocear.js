'use strict';
// Trozos de un dictado con la entonación de la frase entera.
// Antes cada trozo se sintetizaba suelto, como si fuese una frase completa: la voz reiniciaba el tono y el volumen en
// cada uno y los trozos no enlazaban. Ahora se sintetiza la frase entera, con una coma en cada frontera de trozo para
// que el motor haga una pausa con tono de «sigue», y se corta por el medio de esa pausa.
// Regla de seguridad: solo se corta donde hay un silencio inequívoco. Si una frontera no tiene su silencio, o hay dudas
// sobre cuál es, no se corta por dentro de la frase: quien llama sintetiza cada lado por separado. Nunca se parte una palabra.
// Aquí no hay motores de voz: solo texto y cálculo sobre la onda (ffmpeg se usa para leerla).
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');

const FS = 24000;                 // frecuencia de trabajo (la misma del MP3 final)
const MARCO = 120;                // 5 ms a 24 kHz
const T_MARCO = MARCO / FS;
const UMBRAL_SILENCIO = -38;      // dB por debajo del nivel alto de la propia frase
const PAUSA_MINIMA = 0.07;        // un silencio más corto puede ser la oclusión de una p, t, k: no vale para cortar
const TOLERANCIA = 0.30;          // segundos de voz entre donde se espera la pausa y donde está

/** Agrupa los trozos en frases: un trozo que acaba en puntuación fuerte cierra la frase. Devuelve listas de índices. */
function agruparFrases(segmentos) {
  const frases = []; let actual = [];
  segmentos.forEach((s, i) => {
    actual.push(i);
    if (/[.!?…:;][»”")\]]*$/.test(String(s).trim())) { frases.push(actual); actual = []; }
  });
  if (actual.length) frases.push(actual);
  return frases;
}

const acabaEnSigno = (p) => /[,;:.!?]$/.test(p);

/**
 * Texto que se manda al motor para varias partes seguidas (ya limpias con textoParaVoz).
 * Una frontera sin signo recibe una coma, solo para el motor. «cierra» indica si la última parte acaba la frase;
 * si no la acaba, también lleva coma para que el tono no caiga como en un punto.
 */
function textoUnidad(partes, cierra = true) {
  return partes.map((p, i) => (acabaEnSigno(p) || (i === partes.length - 1 && cierra) ? p : p + ',')).join(' ');
}

const letras = (s) => (String(s).match(/[\p{L}\p{N}]/gu) || []).length;

/**
 * Sitios donde el motor puede hacer pausa, en orden: los signos de dentro de cada parte y las fronteras entre partes.
 * @returns {{pos: number, frontera: boolean, tras: number}[]} «pos» son las letras que hay antes; «tras», la parte que cierra (en fronteras).
 */
function sitiosDePausa(partes) {
  const sitios = []; let acum = 0;
  partes.forEach((p, i) => {
    for (const m of p.matchAll(/[,;:.!?]+(?=\s)/g)) sitios.push({ pos: acum + letras(p.slice(0, m.index)), frontera: false, tras: i });
    acum += letras(p);
    if (i < partes.length - 1) sitios.push({ pos: acum, frontera: true, tras: i });
  });
  return sitios;
}

/** Lee un fichero de audio como onda mono a 24 kHz. */
function leerOnda(fichero) {
  const r = spawnSync('ffmpeg', ['-loglevel', 'error', '-i', fichero, '-f', 'f32le', '-ac', '1', '-ar', String(FS), 'pipe:1'], { maxBuffer: 512 * 1024 * 1024 });
  if (r.status !== 0 || !r.stdout.length) throw new Error(`ffmpeg no pudo leer ${fichero}: ${String(r.stderr || '').slice(-200)}`);
  return new Float32Array(r.stdout.buffer.slice(r.stdout.byteOffset, r.stdout.byteOffset + r.stdout.length - (r.stdout.length % 4)));
}

/** Escribe una onda mono a 24 kHz como WAV de 16 bits. */
function escribirWav(fichero, onda) {
  const b = Buffer.alloc(44 + onda.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + onda.length * 2, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(FS, 24); b.writeUInt32LE(FS * 2, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(onda.length * 2, 40);
  for (let i = 0; i < onda.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, onda[i])) * 32767), 44 + i * 2);
  fs.writeFileSync(fichero, b);
}

/** Nivel de cada marco de 5 ms, en dB respecto al nivel alto de la onda (percentil 95). */
function nivelPorMarco(onda) {
  const n = Math.floor(onda.length / MARCO);
  const rms = new Float64Array(n);
  for (let k = 0; k < n; k++) {
    let s = 0;
    for (let j = k * MARCO; j < (k + 1) * MARCO; j++) s += onda[j] * onda[j];
    rms[k] = Math.sqrt(s / MARCO + 1e-12);
  }
  const ordenado = Float64Array.from(rms).sort();
  const alto = ordenado[Math.min(n - 1, Math.floor(n * 0.95))] || 1e-6;
  return Array.from(rms, (x) => 20 * Math.log10(x / alto));
}

/**
 * Dónde empieza y acaba la voz y qué silencios hay dentro.
 * @returns {{ini: number, fin: number, tramos: {ini: number, fin: number}[]}} En segundos. «tramos» incluye los de 40 ms o más.
 */
function silencios(onda) {
  const db = nivelPorMarco(onda);
  const callado = db.map((x) => x < UMBRAL_SILENCIO);
  const primero = callado.indexOf(false); const ultimo = callado.lastIndexOf(false);
  if (primero < 0) return { ini: 0, fin: onda.length / FS, tramos: [] };
  const tramos = [];
  for (let i = primero; i < ultimo; i++) {
    if (!callado[i]) continue;
    let j = i; while (j < ultimo && callado[j]) j++;
    if ((j - i) * T_MARCO >= 0.04) tramos.push({ ini: i * T_MARCO, fin: j * T_MARCO });
    i = j;
  }
  return { ini: primero * T_MARCO, fin: (ultimo + 1) * T_MARCO, tramos };
}

/**
 * Decide por dónde cortar la onda de una unidad (varias partes sintetizadas juntas).
 * Cada sitio de pausa se espera en la proporción de letras que lleva delante, medida sobre el tiempo con voz.
 * Una frontera se corta solo si tiene un único silencio candidato y ese silencio no puede ser de otro sitio.
 * @returns {{cortes: number[]} | {falla: number}} Segundos de cada corte, o la parte tras la que no hay corte seguro.
 */
function elegirCortes(partes, sil) {
  if (partes.length < 2) return { cortes: [] };
  const total = partes.reduce((s, p) => s + letras(p), 0) || 1;
  const conVoz = (t) => (t - sil.ini) - sil.tramos.reduce((s, x) => s + Math.max(0, Math.min(x.fin, t) - x.ini), 0);
  const tv = conVoz(sil.fin);
  const pausas = sil.tramos.filter((x) => x.fin - x.ini >= PAUSA_MINIMA).map((x) => ({ ...x, voz: conVoz(x.ini) }));
  const sitios = sitiosDePausa(partes).map((s) => ({ ...s, esperado: s.pos / total * tv }));
  const candidatas = sitios.map((s) => pausas.filter((p) => Math.abs(p.voz - s.esperado) <= TOLERANCIA));
  const cortes = [];
  for (let k = 0; k < sitios.length; k++) {
    if (!sitios[k].frontera) continue;
    const unica = candidatas[k].length === 1 ? candidatas[k][0] : null;
    const compartida = unica && candidatas.some((c, j) => j !== k && c.includes(unica));
    if (!unica || compartida) return { falla: sitios[k].tras };
    cortes.push((unica.ini + unica.fin) / 2);
  }
  return { cortes };
}

/** Recorta el silencio de los bordes de una pieza (deja un margen) y la funde 10 ms para que no chasquee. */
function pulir(pieza) {
  const db = nivelPorMarco(pieza);
  // el nivel se mide respecto a la propia pieza: -45 dB bajo su nivel alto ya no es voz
  const primero = db.findIndex((x) => x > -45); const ultimo = db.findLastIndex((x) => x > -45);
  if (primero < 0) return pieza;
  const a = Math.max(0, primero * MARCO - Math.round(0.03 * FS));
  const b = Math.min(pieza.length, (ultimo + 1) * MARCO + Math.round(0.06 * FS));
  const x = pieza.slice(a, b);
  const f = Math.min(Math.round(0.01 * FS), x.length >> 1);
  for (let i = 0; i < f; i++) { x[i] *= i / f; x[x.length - 1 - i] *= i / f; }
  return x;
}

/** Ganancia (dB) que deja el volumen medio de la voz en -20 dB sin que el pico pase de -1,5 dB. */
function gananciaDe(onda, ini, fin) {
  let s = 0; let pico = 1e-9;
  const a = Math.floor(ini * FS); const b = Math.min(onda.length, Math.ceil(fin * FS));
  for (let i = a; i < b; i++) { s += onda[i] * onda[i]; const v = Math.abs(onda[i]); if (v > pico) pico = v; }
  const medio = 10 * Math.log10(s / Math.max(1, b - a) + 1e-12);
  return Math.min(-20 - medio, -1.5 - 20 * Math.log10(pico));
}

/**
 * Parte la onda de una unidad en una pieza por parte.
 * @returns {{piezas: Float32Array[], ganancia: number} | {falla: number}} La misma ganancia vale para todas las piezas:
 *   así el volumen no salta de un trozo al siguiente.
 */
function trocear(onda, partes) {
  const sil = silencios(onda);
  const r = elegirCortes(partes, sil);
  if (r.falla !== undefined) return r;
  const limites = [sil.ini, ...r.cortes, sil.fin];
  const piezas = partes.map((_, i) => pulir(onda.slice(Math.floor(limites[i] * FS), Math.ceil(limites[i + 1] * FS))));
  return { piezas, ganancia: gananciaDe(onda, sil.ini, sil.fin) };
}

module.exports = { agruparFrases, textoUnidad, sitiosDePausa, leerOnda, escribirWav, silencios, elegirCortes, trocear, FS, PAUSA_MINIMA, TOLERANCIA };
