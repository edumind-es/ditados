'use strict';
// Audio de un dictado con tres motores, elegidos por la voz:
//  - Kokoro-82M (hexgrad, Apache 2.0) para las voces castellanas dora, santa y alex, vía src/voz_kokoro.py en .cache/tts-venv;
//  - Piper (Open Home Foundation, GPL-3.0) para las voces castellanas sharvard y davefx, vía src/voz_piper.py en el mismo entorno;
//  - aHoTTS (HiTZ) para las voces gallegas del Proxecto Nós y las castellanas antiguas (laura, alejandro).
// Se llama a los motores solo al generar, sin proceso residente: en clase no se sintetiza nada.
// Salida: <id>-completo.mp3 y <id>-sNN.mp3 (mono, 64 kbps, volumen normalizado), igual que el prototipo.
// Los trozos (sNN) salen de la frase entera cortada en sus pausas (src/trocear.js), no de sintetizar cada trozo suelto.
// Cada carpeta de audio lleva un huellas.json: si cambia el texto, la voz o el método, el clip se vuelve a generar.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync, spawnSync } = require('node:child_process');
const { idOpcion, textoPlano } = require('./validar');
const { agruparFrases, textoUnidad, leerOnda, escribirWav, trocear } = require('./trocear');

const AHOTTS_DIR = process.env.DITADOS_AHOTTS || '/var/www/edumind_escribe/voz/aHoTTS';
const PYTHON_HF = process.env.DITADOS_PYTHON_HF || '/var/www/edumind_escribe/voz/.venv/bin/python';
const VOCES_CACHE = process.env.DITADOS_VOCES || path.join(__dirname, '..', '.cache', 'voces');
const PYTHON_KOKORO = process.env.DITADOS_KOKORO_PYTHON || path.join(__dirname, '..', '.cache', 'tts-venv', 'bin', 'python');

// Voces que sintetiza Kokoro y su nombre dentro del modelo. Cualquier otra voz va por aHoTTS.
const KOKORO = { dora: 'ef_dora', santa: 'em_santa', alex: 'em_alex' };
const KOKORO_VELOCIDAD = 0.9;   // algo más lento que la voz nativa: es para dictar
// Voces de Piper y el nombre de su modelo en rhasspy/piper-voices (es/es_ES/<voz>/medium). Se guardan en <caché de voces>/piper/.
const PIPER = { sharvard: 'es_ES-sharvard-medium', davefx: 'es_ES-davefx-medium' };
const PIPER_ESCALA = 1.1;       // length_scale: más de 1 es más lento
const PYTHON_PIPER = process.env.DITADOS_PIPER_PYTHON || PYTHON_KOKORO;

/** Motor que sintetiza una voz: 'kokoro', 'piper' o 'ahotts'. */
function motorDe(voz) { return KOKORO[voz] ? 'kokoro' : PIPER[voz] ? 'piper' : 'ahotts'; }

function hayFfmpeg() { return spawnSync('ffmpeg', ['-version']).status === 0; }
function hayAhotts() { return fs.existsSync(path.join(AHOTTS_DIR, 'ahotts', 'tts')); }
function hayKokoro() { return fs.existsSync(PYTHON_KOKORO); }

/** Hay algún motor de voz y ffmpeg. Si falta el motor de una voz concreta, generarAudio lo dice al generar. */
function disponible() {
  return hayFfmpeg() && (hayAhotts() || hayKokoro());
}

/** Sintetiza varios textos de una vez con Kokoro (el modelo tarda unos segundos en cargar; se carga una sola vez). */
function sintetizarKokoro(trabajos, voz) {
  if (!hayKokoro()) {
    throw new Error(`la voz «${voz}» necesita Kokoro en ${PYTHON_KOKORO} (ver README, «Con audio») o la variable DITADOS_KOKORO_PYTHON`);
  }
  const peticion = { voz: KOKORO[voz], velocidad: KOKORO_VELOCIDAD, trabajos: trabajos.map((t) => ({ texto: textoParaVoz(t.texto, 'es'), wav: t.wav })) };
  const r = spawnSync(PYTHON_KOKORO, ['-I', path.join(__dirname, 'voz_kokoro.py')], {
    input: JSON.stringify(peticion), encoding: 'utf8', timeout: 1800000, maxBuffer: 64 * 1024 * 1024,
  });
  if (r.status !== 0 || !trabajos.every((t) => fs.existsSync(t.wav))) {
    throw new Error(`Kokoro falló: ${String(r.stderr || r.error || '').trim().split('\n').slice(-3).join(' · ').slice(-400)}`);
  }
}

/** Sintetiza varios textos de una vez con Piper. El modelo .onnx y su .json tienen que estar en <caché de voces>/piper/. */
function sintetizarPiper(trabajos, voz) {
  const modelo = path.join(VOCES_CACHE, 'piper', `${PIPER[voz]}.onnx`);
  if (!fs.existsSync(PYTHON_PIPER) || !fs.existsSync(modelo)) {
    throw new Error(`la voz «${voz}» necesita Piper en ${PYTHON_PIPER} y el modelo ${modelo} (ver README, «Con audio»)`);
  }
  const peticion = { modelo, escala: PIPER_ESCALA, trabajos: trabajos.map((t) => ({ texto: textoParaVoz(t.texto, 'es'), wav: t.wav })) };
  const r = spawnSync(PYTHON_PIPER, ['-I', path.join(__dirname, 'voz_piper.py')], {
    input: JSON.stringify(peticion), encoding: 'utf8', timeout: 1800000, maxBuffer: 64 * 1024 * 1024,
  });
  if (r.status !== 0 || !trabajos.every((t) => fs.existsSync(t.wav))) {
    throw new Error(`Piper falló: ${String(r.stderr || r.error || '').trim().split('\n').slice(-3).join(' · ').slice(-400)}`);
  }
}

/** Sintetiza una lista de {texto, wav} con el motor que corresponde a la voz. */
function sintetizarClips(trabajos, lang, voz) {
  if (!trabajos.length) return;
  const motor = motorDe(voz);
  if (motor === 'kokoro') sintetizarKokoro(trabajos, voz);
  else if (motor === 'piper') sintetizarPiper(trabajos, voz);
  else for (const t of trabajos) sintetizar(t.texto, lang, voz, t.wav);
}

/** Carpeta de la voz: primero la caché propia, después la de aHoTTS; si no existe, se descarga de Hugging Face. */
function carpetaVoz(lang, voz) {
  const propia = path.join(VOCES_CACHE, lang, voz);
  if (fs.existsSync(path.join(propia, 'vits.onnx'))) return propia;
  const ajena = path.join(AHOTTS_DIR, 'ahotts', 'voices', lang, voz);
  if (fs.existsSync(path.join(ajena, 'vits.onnx'))) return ajena;
  fs.mkdirSync(propia, { recursive: true });
  // Descarga con huggingface_hub del entorno de escribe (no instalamos nada nuevo).
  execFileSync(PYTHON_HF, ['-c',
    `from huggingface_hub import hf_hub_download; import shutil; p = hf_hub_download(repo_id='HiTZ/TTS-${lang}_${voz}', filename='vits.onnx'); shutil.copy2(p, '${path.join(propia, 'vits.onnx')}')`,
  ], { stdio: ['ignore', 'ignore', 'pipe'], timeout: 600000 });
  return propia;
}

/**
 * Prepara el texto para el motor de voz: ni se lee ni se imprime, solo se escucha.
 * En castellano aHoTTS lee ISO-8859-1, y los puntos suspensivos (…), la raya (—) o las comillas tipográficas
 * no existen en esa tabla: llegaban como un carácter cualquiera y la voz soltaba un sonido suelto a mitad de frase.
 * Los puntos suspensivos pasan a punto (misma pausa), la raya a coma y las comillas se quitan.
 */
function textoParaVoz(texto, lang) {
  let t = String(texto || '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s*…\s*/g, '. ')                 // puntos suspensivos → pausa de punto
    .replace(/\.{3,}/g, '. ')
    .replace(/^\s*[—–-]\s*/gm, '')             // raya de diálogo al empezar: no se lee
    .replace(/\s*[—–]\s*/g, ', ')              // raya o guion largo en medio → pausa de coma
    .replace(/[«»“”"‘’]/g, '')                   // comillas: no suenan
    .replace(/\s*·\s*/g, ', ')
    .replace(/\s*([,;:.!?])\s*\1+/g, '$1 ')    // signos repetidos tras las sustituciones (". ." → ".")
    .replace(/,\s*([.;:!?])/g, '$1')            // coma pegada a otro signo (",." → ".")
    .replace(/\s+([,;:.!?])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/:$/, '.');                         // dos puntos al final de un trozo: el motor añadía un sonido suelto
  return t;
}

/** Sintetiza un texto a WAV con aHoTTS. En castellano el binario lee ISO-8859-1: lo que no cabe ahí no se envía. */
function sintetizar(textoOriginal, lang, voz, wav) {
  let texto = textoParaVoz(textoOriginal, lang);
  if (lang !== 'gl') texto = texto.replace(/[^\u0000-\u00ff]/g, '');
  const vozDir = carpetaVoz(lang, voz);
  const args = lang === 'gl'
    ? ['-Lang=gl', '-Method=Vits', '-HDicDB=./ahotts/dicts/gl/cotovia', `-voice_path=${vozDir}`, wav]
    : ['-Lang=es', '-Method=Vits', '-HDic=./ahotts/dicts/es/es_dicc', `-voice_path=${vozDir}`, wav];
  // El binario lee el texto por la entrada estándar; en castellano espera ISO-8859-1.
  const entrada = Buffer.concat([Buffer.from(texto, lang === 'gl' ? 'utf8' : 'latin1'), Buffer.from('\n')]);
  const r = spawnSync('./ahotts/tts', args, {
    cwd: AHOTTS_DIR, input: entrada, timeout: 120000,
    env: { ...process.env, LD_LIBRARY_PATH: AHOTTS_DIR },
  });
  if (r.status !== 0 || !fs.existsSync(wav)) {
    throw new Error(`aHoTTS falló con «${texto.slice(0, 40)}…»: ${String(r.stderr || '').slice(-300)}`);
  }
}

/** Volumen medio y de pico de un fichero de audio, en dB, medidos con ffmpeg. */
function medirVolumen(fichero) {
  const r = spawnSync('ffmpeg', ['-i', fichero, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' });
  const medio = /mean_volume:\s*(-?[\d.]+) dB/.exec(r.stderr);
  const pico = /max_volume:\s*(-?[\d.]+) dB/.exec(r.stderr);
  if (!medio || !pico) throw new Error(`ffmpeg no pudo medir el volumen de ${path.basename(fichero)}`);
  return { medio: Number(medio[1]), pico: Number(pico[1]) };
}

/**
 * WAV → MP3 mono 64 kbps con el volumen igualado.
 * - El motor empieza a hablar en la primera muestra, sin silencio: con 400 ms de colchón delante el navegador ya
 *   está reproduciendo cuando llega la primera sílaba (con menos se perdía el arranque de la palabra), y un fundido
 *   de 20 ms evita el chasquido.
 * - Detrás se recorta la cola de silencio del motor (variable, hasta casi un segundo) y se deja siempre la misma,
 *   400 ms, para que el dictado trozo a trozo tenga un ritmo regular.
 * - El volumen se iguala con una ganancia fija medida antes (volumen medio a -20 dB, pico como mucho a -1,5 dB).
 *   El filtro loudnorm de una sola pasada, que se usaba antes, falla con clips de menos de tres segundos: algunos
 *   trozos cortos salían casi mudos o con el volumen variando dentro de la misma palabra.
 * - «ganancia» (dB) fija el volumen desde fuera: los trozos de una misma frase llevan todos la de su frase.
 */
function aMp3(wav, mp3, { ganancia: fijada } = {}) {
  const recortado = wav.replace(/\.wav$/, '.rec.wav');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav,
    '-af', 'areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse', recortado],
  { stdio: ['ignore', 'ignore', 'pipe'] });
  let ganancia = fijada;
  if (ganancia === undefined) { const v = medirVolumen(recortado); ganancia = Math.min(-20 - v.medio, -1.5 - v.pico); }
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', recortado,
    '-af', `volume=${ganancia.toFixed(2)}dB,adelay=400:all=1,afade=t=in:st=0.4:d=0.02,apad=pad_dur=0.4`,
    '-ac', '1', '-ar', '24000', '-b:a', '64k', mp3], { stdio: ['ignore', 'ignore', 'pipe'] });
  fs.rmSync(recortado, { force: true });
}

// Versión del método de generación: al cambiarla, todo el audio en caché deja de valer y se regenera.
const METODO = 'frase-entera-1';

/** Huella de un clip: cambia si cambia el texto, la voz o el método. */
function huellaDe(voz, texto) {
  return crypto.createHash('sha1').update(`${METODO}|${voz}|${texto}`).digest('hex').slice(0, 16);
}
function leerHuellas(outDir) {
  try { return JSON.parse(fs.readFileSync(path.join(outDir, 'huellas.json'), 'utf8')); } catch (e) { return {}; }
}
function guardarHuellas(outDir, huellas) {
  fs.writeFileSync(path.join(outDir, 'huellas.json'), JSON.stringify(huellas, null, 1) + '\n');
}
/** Un clip en caché vale si el MP3 existe y se generó con este mismo texto, voz y método. */
function vigente(outDir, huellas, nombre, huella) {
  return huellas[nombre] === huella && fs.existsSync(path.join(outDir, `${nombre}.mp3`));
}

/**
 * Genera (o reutiliza, si siguen vigentes) todos los MP3 de un dictado.
 * @returns {{generados: number, reutilizados: number, ficheros: string[]}} «ficheros» son los MP3 de este dictado
 *   (en la carpeta puede quedar alguno antiguo de cuando el texto tenía más trozos).
 */
function generarAudio(d, outDir, voz, opts = {}) {
  const completos = []; const grupos = [];
  for (const o of d.opcions) {
    const ident = idOpcion(d, o);
    completos.push({ nombre: `${ident}-completo`, texto: textoPlano(o.texto) });
    grupos.push({ ident, segmentos: o.segmentos });
  }
  const a = generarClips(completos, d.lang, voz, outDir, opts);
  const b = generarTrozos(grupos, d.lang, voz, outDir, opts);
  return { generados: a.generados + b.generados, reutilizados: a.reutilizados + b.reutilizados, ficheros: [...a.ficheros, ...b.ficheros] };
}

/**
 * Genera (o reutiliza) un MP3 por cada {nombre, texto} en outDir/<nombre>.mp3. Lo usan los textos completos y las muestras de voz.
 * @returns {{generados: number, reutilizados: number, ficheros: string[]}}
 */
function generarClips(clips, lang, voz, outDir, { forzar = false, log = () => {} } = {}) {
  fs.mkdirSync(outDir, { recursive: true });
  const huellas = leerHuellas(outDir);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ditados-audio-'));
  let generados = 0; let reutilizados = 0;
  try {
    // Primero se decide qué falta; después se sintetiza (Kokoro y Piper, todo de una vez; aHoTTS, clip a clip) y se convierte a MP3.
    const pendientes = [];
    for (const c of clips) {
      const huella = huellaDe(voz, c.texto);
      if (!forzar && vigente(outDir, huellas, c.nombre, huella)) { reutilizados++; continue; }
      pendientes.push({ ...c, huella, wav: path.join(tmp, `${c.nombre}.wav`), mp3: path.join(outDir, `${c.nombre}.mp3`) });
    }
    if (pendientes.length) log(`  audio: sintetizando ${pendientes.length} clips con ${motorDe(voz)} (${voz})`);
    sintetizarClips(pendientes, lang, voz);
    for (const t of pendientes) { aMp3(t.wav, t.mp3); huellas[t.nombre] = t.huella; generados++; }
    if (pendientes.length) guardarHuellas(outDir, huellas);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  return { generados, reutilizados, ficheros: clips.map((c) => `${c.nombre}.mp3`) };
}

/**
 * Genera (o reutiliza) los MP3 de los trozos, <ident>-sNN.mp3, sintetizando frases enteras y cortándolas en sus pausas.
 * Va por rondas: en cada una se sintetizan todas las unidades pendientes de una vez (el modelo se carga una sola vez);
 * la unidad que no tiene corte seguro en una frontera se divide ahí y sus dos mitades pasan a la ronda siguiente.
 * @param {{ident: string, segmentos: string[]}[]} grupos  Un grupo por texto.
 * @returns {{generados: number, reutilizados: number, ficheros: string[], enFrase: number, sueltos: number}}
 */
function generarTrozos(grupos, lang, voz, outDir, { forzar = false, log = () => {} } = {}) {
  fs.mkdirSync(outDir, { recursive: true });
  const huellas = leerHuellas(outDir);
  const nombre = (g, i) => `${g.ident}-s${String(i + 1).padStart(2, '0')}`;
  // El audio de un trozo depende de toda su frase: la huella lleva todos los trozos del texto y su posición.
  const huella = (g, i) => huellaDe(voz, `${JSON.stringify(g.segmentos)}#${i}`);
  const ficheros = []; let generados = 0; let reutilizados = 0; let enFrase = 0; let sueltos = 0;
  let cola = [];
  for (const g of grupos) {
    g.segmentos.forEach((_, i) => ficheros.push(`${nombre(g, i)}.mp3`));
    if (!forzar && g.segmentos.every((_, i) => vigente(outDir, huellas, nombre(g, i), huella(g, i)))) { reutilizados += g.segmentos.length; continue; }
    for (const idx of agruparFrases(g.segmentos)) cola.push({ g, idx, cierra: true });
  }
  if (!cola.length) return { generados, reutilizados, ficheros, enFrase, sueltos };
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ditados-trozos-'));
  try {
    for (let ronda = 1; cola.length; ronda++) {
      log(`  audio: ${cola.length} frases o partes de frase con ${motorDe(voz)} (${voz}), ronda ${ronda}`);
      const partesDe = (u) => u.idx.map((i) => textoParaVoz(u.g.segmentos[i], lang));
      const trabajos = cola.map((u, k) => ({ texto: textoUnidad(partesDe(u), u.cierra), wav: path.join(tmp, `r${ronda}-${k}.wav`) }));
      sintetizarClips(trabajos, lang, voz);
      const siguiente = [];
      cola.forEach((u, k) => {
        const r = trocear(leerOnda(trabajos[k].wav), partesDe(u));
        if (r.falla !== undefined) {
          // Sin pausa inequívoca tras esa parte: no se corta por dentro; cada lado se sintetiza por su cuenta.
          const corte = r.falla + 1;
          siguiente.push({ g: u.g, idx: u.idx.slice(0, corte), cierra: false }, { g: u.g, idx: u.idx.slice(corte), cierra: u.cierra });
          return;
        }
        r.piezas.forEach((pieza, j) => {
          const i = u.idx[j]; const wav = path.join(tmp, `${nombre(u.g, i)}.wav`);
          escribirWav(wav, pieza);
          aMp3(wav, path.join(outDir, `${nombre(u.g, i)}.mp3`), { ganancia: r.ganancia });
          huellas[nombre(u.g, i)] = huella(u.g, i); generados++;
          if (u.idx.length > 1) enFrase++; else sueltos++;
        });
        fs.rmSync(trabajos[k].wav, { force: true });
      });
      cola = siguiente;
    }
    guardarHuellas(outDir, huellas);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  log(`  audio: ${enFrase} trozos cortados de su frase, ${sueltos} sintetizados solos`);
  return { generados, reutilizados, ficheros, enFrase, sueltos };
}

module.exports = { generarAudio, generarClips, generarTrozos, huellaDe, sintetizar, sintetizarKokoro, sintetizarPiper, sintetizarClips, motorDe, aMp3, textoParaVoz, disponible, METODO, AHOTTS_DIR, KOKORO, PIPER };
