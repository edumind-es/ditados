'use strict';
// Orquestador: lee contenido/, valida, genera audio, presentación, impresos, documentos y catálogo en dist/.
// Solo los dictados con estado «publicado» llegan a dist/ (denegación por defecto: lo no publicado no existe en la web).
const fs = require('node:fs');
const crypto = require('node:crypto');
const path = require('node:path');
const { validar, idDitado } = require('./validar');
const { generarPresentacion, nombrePresentacion } = require('./gen_presentacion');
const { generarImpresos, nombresImpresos } = require('./gen_impresos');
const { miclase, textosDocente, nombresDocente } = require('./gen_docente');
const { paginaIndice, paginaDitado, paginaVoces } = require('./gen_catalogo');
const { MUESTRAS_VOZ } = require('./textos');
const { htmlAPdf } = require('./pdf');
const { generarKit, nombresKit } = require('./gen_kit');
const { generarPaquete } = require('./gen_paquete');
const { generarRapido } = require('./gen_rapido');
const odt = require('./odt');
const audio = require('./audio');
const { FUENTES_DIR, RAIZ } = require('./html');
const { leerCurriculo } = require('./curriculo');

const CONTENIDO = path.join(RAIZ, 'contenido');
/** Marca corta del contenido de un fichero. Sirve para la versión que llevan las direcciones de los MP3 (?v=…). */
const marcaDe = (fichero) => crypto.createHash('sha1').update(fs.readFileSync(fichero)).digest('hex').slice(0, 10);
/**
 * Marca de cada PDF o ZIP de «rutas» (relativas a «base»). Igual que los MP3, se sirven con caché de 30 días y su nombre
 * no cambia: la marca va en la dirección de descarga (?v=…) para que no se baje la copia vieja tras corregir un dictado.
 */
const versionesDe = (base, rutas) => Object.fromEntries(rutas
  .filter((r) => r && /\.(pdf|zip)$/.test(r) && fs.existsSync(path.join(base, r)))
  .map((r) => [r, marcaDe(path.join(base, r))]));
const AUDIO_CACHE = process.env.DITADOS_AUDIO || path.join(RAIZ, '.cache', 'audio');

/** Configuración más el currículo por lengua (contenido/curriculo/), que usan la validación y el catálogo. */
function leerConfig() {
  return { ...JSON.parse(fs.readFileSync(path.join(CONTENIDO, 'config.json'), 'utf8')), curriculo: leerCurriculo() };
}

function leerDitados() {
  return fs.readdirSync(CONTENIDO).filter((f) => /^(gl|es)-\d+\.json$/.test(f)).sort()
    .map((f) => ({ fichero: f, d: JSON.parse(fs.readFileSync(path.join(CONTENIDO, f), 'utf8')) }));
}

/** Valida todos los dictados. Devuelve true si no hay errores. */
function validarTodo({ log = console.log } = {}) {
  const config = leerConfig();
  let ok = true;
  for (const { fichero, d } of leerDitados()) {
    const r = validar(d, config);
    log(`${fichero}: ${r.errores.length ? 'ERRORES' : 'correcto'} (${d.estado})`);
    r.errores.forEach((e) => log(`  ✗ ${e}`));
    r.avisos.forEach((a) => log(`  · aviso: ${a}`));
    if (r.errores.length) ok = false;
  }
  return ok;
}

/**
 * Compila la web en dist/.
 * @param {{sinAudio?: boolean, sinPdf?: boolean, solo?: string, log?: Function}} opts
 */
function build(opts = {}) {
  const log = opts.log || console.log;
  const config = leerConfig();
  const dist = opts.dist || path.join(RAIZ, 'dist');
  fs.mkdirSync(dist, { recursive: true });
  fs.mkdirSync(path.join(dist, 'fonts'), { recursive: true });
  for (const f of fs.readdirSync(FUENTES_DIR)) fs.copyFileSync(path.join(FUENTES_DIR, f), path.join(dist, 'fonts', f));

  const entradas = [];
  const problemas = [];
  const hayAudio = !opts.sinAudio && audio.disponible();
  const hayOdt = !opts.sinPdf && odt.disponible();
  if (!opts.sinPdf && !hayOdt) log('aviso: LibreOffice no disponible; no se generan ODT.');
  if (!opts.sinAudio && !hayAudio) log('aviso: ni Kokoro ni aHoTTS disponibles, o falta ffmpeg; la presentación usará la voz del navegador.');

  // Kit fijo por lengua: tarjeta (2 páginas) y cuaderno de reglas (1 página). Va antes porque el paquete de cada dictado lo incluye.
  const kit = {};
  if (!opts.sinPdf) {
    fs.mkdirSync(path.join(dist, 'kit'), { recursive: true });
    for (const lang of ['gl', 'es']) {
      const k = generarKit(lang); const n = nombresKit(lang);
      const pT = htmlAPdf(k.tarxeta, path.join(dist, 'kit', n.tarxeta));
      const pC = htmlAPdf(k.caderno, path.join(dist, 'kit', n.caderno));
      if (pT !== 2) problemas.push(`kit ${lang}: la tarjeta ocupa ${pT} páginas y tiene que ocupar 2.`);
      if (pC !== 1) problemas.push(`kit ${lang}: el cuaderno ocupa ${pC} páginas y tiene que ocupar 1.`);
      kit[lang] = { tarxeta: `kit/${n.tarxeta}`, caderno: `kit/${n.caderno}` };
      if (hayOdt) {
        try {
          odt.htmlAOdt(k.tarxeta, path.join(dist, 'kit', n.tarxeta.replace(/\.pdf$/, '.odt')));
          odt.htmlAOdt(k.caderno, path.join(dist, 'kit', n.caderno.replace(/\.pdf$/, '.odt')));
          kit[lang].tarxetaOdt = `kit/${n.tarxeta.replace(/\.pdf$/, '.odt')}`;
          kit[lang].cadernoOdt = `kit/${n.caderno.replace(/\.pdf$/, '.odt')}`;
        } catch (e) { problemas.push(`kit ${lang}: odt: ${e.message}`); }
      }
      kit[lang].versiones = versionesDe(dist, [kit[lang].tarxeta, kit[lang].caderno]);
      log(`kit ${lang}: tarjeta ${pT} páginas · cuaderno ${pC} página(s)`);
    }
  }

  for (const { fichero, d } of leerDitados()) {
    const id = idDitado(d);
    if (opts.solo && opts.solo !== id) continue;
    const r = validar(d, config);
    if (r.errores.length) { problemas.push(`${fichero}: ${r.errores.join(' | ')}`); continue; }
    if (d.estado !== 'publicado') { log(`${id}: ${d.estado}, no se publica`); continue; }
    log(`${id}: ${d.titulo}`);
    const carpeta = path.join(dist, id);
    const descargas = path.join(carpeta, 'descargas');
    fs.mkdirSync(descargas, { recursive: true });

    // Audio (caché fuera de dist para no volver a sintetizar en cada compilación)
    const voz = d.voz || config.voces[d.lang].defecto;
    let audioDir = null;
    const ficherosAudio = [];
    const marcasAudio = [];   // una por cada MP3 de la ficha: de ahí sale la versión de sus direcciones
    if (hayAudio && voz) {
      audioDir = path.join(AUDIO_CACHE, id, voz);
      try {
        const res = audio.generarAudio(d, audioDir, voz, { log });
        log(`  audio: ${res.generados} nuevos, ${res.reutilizados} reutilizados (voz ${voz})`);
        const destAudio = path.join(carpeta, 'audio');
        fs.mkdirSync(destAudio, { recursive: true });
        // Solo los MP3 de este dictado: en la caché puede quedar alguno de cuando el texto tenía más trozos.
        for (const f of res.ficheros) {
          fs.copyFileSync(path.join(audioDir, f), path.join(destAudio, f));
          ficherosAudio.push(`audio/${f}`);
          marcasAudio.push(marcaDe(path.join(audioDir, f)));
        }
      } catch (e) {
        problemas.push(`${id}: audio: ${e.message}`);
        audioDir = null;
      }
    }

    // Presentación. «revision» son los datos que el modo de revisión de la voz (?revisar=1) anota en cada aviso.
    const revision = (v) => ({
      modelo: ((config.voces[d.lang].modelos || {})[v]) || audio.motorDe(v),
      metodo: audio.METODO,
      textoVoz: (s) => audio.textoParaVoz(s, d.lang),
    });
    const pres = generarPresentacion(d, { audioDir, voz, revision: revision(voz) });
    const nombrePres = nombrePresentacion(d);
    fs.writeFileSync(path.join(carpeta, nombrePres), pres.html);
    log(`  presentación: ${Math.round(pres.html.length / 1024)} KB, ${pres.conAudio ? 'con audio' : 'voz del navegador'}`);

    // Impresos
    const nombres = nombresImpresos(d);
    const ficheros = { presentacion: nombrePres, ficha: null, repetido: null, textos: null, miclase: [], audio: ficherosAudio };
    ficheros.formatos = {};
    // Voces entre las que elige el docente: la del dictado y las «publicadas» de su lengua. Cada voz extra lleva su propia
    // presentación (en voz-<voz>/, fuera del paquete ZIP) y solo el audio completo de cada texto, para escucharlo en la ficha.
    ficheros.voces = [];
    if (pres.conAudio) {
      ficheros.voces.push({ voz, presentacion: nombrePres, audio: 'audio' });
      for (const otra of (config.voces[d.lang].publicadas || []).filter((v) => v !== voz)) {
        try {
          const dir = path.join(AUDIO_CACHE, id, otra);
          const res = audio.generarAudio(d, dir, otra, { log });
          const p = generarPresentacion(d, { audioDir: dir, voz: otra, revision: revision(otra) });
          if (!p.conAudio) continue;
          fs.mkdirSync(path.join(carpeta, `voz-${otra}`), { recursive: true });
          fs.writeFileSync(path.join(carpeta, `voz-${otra}`, nombrePres), p.html);
          fs.mkdirSync(path.join(carpeta, 'audio', otra), { recursive: true });
          for (const f of res.ficheros.filter((x) => x.endsWith('-completo.mp3'))) {
            fs.copyFileSync(path.join(dir, f), path.join(carpeta, 'audio', otra, f));
            marcasAudio.push(marcaDe(path.join(dir, f)));
          }
          ficheros.voces.push({ voz: otra, presentacion: `voz-${otra}/${nombrePres}`, audio: `audio/${otra}` });
          log(`  voz ${otra}: ${res.generados} clips nuevos, ${res.reutilizados} reutilizados`);
        } catch (e) { problemas.push(`${id}: voz ${otra}: ${e.message}`); }
      }
    }
    // Versión del audio de la ficha: cambia si cambia cualquiera de sus MP3. Va en las direcciones (?v=…) porque los MP3 se
    // sirven con caché de 30 días: sin ella, tras regenerar un audio se seguiría oyendo el viejo.
    ficheros.versionAudio = marcasAudio.length ? crypto.createHash('sha1').update(marcasAudio.join()).digest('hex').slice(0, 10) : null;
    if (!opts.sinPdf) {
      for (const formato of ['A4', 'A3', 'grande']) {
        const impresos = generarImpresos(d, config, formato);
        const n = nombresImpresos(d, formato);
        const pFicha = htmlAPdf(impresos.ficha, path.join(descargas, n.ficha));
        const pRep = htmlAPdf(impresos.repetido, path.join(descargas, n.repetido));
        log(`  ficha ${formato}: ${pFicha} páginas · repetido: ${pRep} página(s)`);
        if (pFicha !== impresos.paginas.ficha) problemas.push(`${id}: la ficha ${formato} ocupa ${pFicha} páginas y tiene que ocupar ${impresos.paginas.ficha}.`);
        if (pRep !== impresos.paginas.repetido) problemas.push(`${id}: el dictado repetido ${formato} ocupa ${pRep} páginas y tiene que ocupar ${impresos.paginas.repetido}.`);
        ficheros.formatos[formato] = { ficha: `descargas/${n.ficha}`, repetido: `descargas/${n.repetido}` };
      }
      ficheros.ficha = ficheros.formatos.A4.ficha;
      ficheros.repetido = ficheros.formatos.A4.repetido;
      // ODT editables (solo A4), si hay LibreOffice
      if (hayOdt) {
        const impresos = generarImpresos(d, config, 'A4');
        const n = nombresImpresos(d, 'A4');
        try {
          odt.htmlAOdt(impresos.ficha, path.join(descargas, n.ficha.replace(/\.pdf$/, '.odt')));
          odt.htmlAOdt(impresos.repetido, path.join(descargas, n.repetido.replace(/\.pdf$/, '.odt')));
          ficheros.odt = { ficha: `descargas/${n.ficha.replace(/\.pdf$/, '.odt')}`, repetido: `descargas/${n.repetido.replace(/\.pdf$/, '.odt')}` };
          log('  odt: ficha y repetido');
        } catch (e) { problemas.push(`${id}: odt: ${e.message}`); }
      }
    }

    // Documentos del docente
    const nd = nombresDocente(d);
    fs.writeFileSync(path.join(descargas, nd.textos), textosDocente(d, config.curriculo));
    ficheros.textos = `descargas/${nd.textos}`;
    for (const o of d.opcions) {
      fs.writeFileSync(path.join(descargas, nd.miclase(o)), miclase(d, o));
      ficheros.miclase.push(`descargas/${nd.miclase(o)}`);
    }

    // Paquete sin conexión (ZIP) con todo lo del dictado y el kit de su lengua
    try {
      ficheros.paquete = generarPaquete(d, carpeta, kit[d.lang], dist);
      log(`  paquete: ${ficheros.paquete} (${Math.round(fs.statSync(path.join(carpeta, ficheros.paquete)).size / 1024)} KB)`);
    } catch (e) { problemas.push(`${id}: paquete: ${e.message}`); }

    ficheros.versiones = versionesDe(carpeta, [ficheros.paquete, ...Object.values(ficheros.formatos).flatMap((x) => [x.ficha, x.repetido])]);
    fs.writeFileSync(path.join(carpeta, 'index.html'), paginaDitado(d, ficheros, pres.conAudio ? voz : null, kit[d.lang], config.curriculo));
    entradas.push({ d, ficheros, voz: pres.conAudio ? voz : null });
  }

  if (!opts.solo) {
    // Página «Voces»: las mismas frases de muestra en cada voz publicada, para escuchar antes de elegir
    const muestras = {};
    if (hayAudio) {
      for (const lang of ['gl', 'es']) {
        for (const v of config.voces[lang].publicadas || []) {
          try {
            const dir = path.join(AUDIO_CACHE, '_muestras', lang, v);
            audio.generarClips(MUESTRAS_VOZ[lang].map((texto, i) => ({ nombre: `${v}-${i + 1}`, texto })), lang, v, dir, { log });
            const dest = path.join(dist, 'voces', 'audio', lang);
            fs.mkdirSync(dest, { recursive: true });
            const clips = MUESTRAS_VOZ[lang].map((_, i) => `${v}-${i + 1}.mp3`);
            for (const f of clips) fs.copyFileSync(path.join(dir, f), path.join(dest, f));
            (muestras[lang] = muestras[lang] || []).push({ voz: v, clips: clips.map((f) => `audio/${lang}/${f}?v=${marcaDe(path.join(dir, f))}`) });
          } catch (e) { problemas.push(`voces: ${lang} ${v}: ${e.message}`); }
        }
      }
    }
    const hayVoces = Object.keys(muestras).length > 0;
    if (hayVoces) fs.writeFileSync(path.join(dist, 'voces', 'index.html'), paginaVoces(muestras, config));
    fs.writeFileSync(path.join(dist, 'index.html'), paginaIndice(entradas, kit, config, { voces: hayVoces }));
    // Dictado rápido: página pública que genera la presentación en el navegador a partir de un texto pegado
    fs.mkdirSync(path.join(dist, 'rapido'), { recursive: true });
    fs.writeFileSync(path.join(dist, 'rapido', 'index.html'), generarRapido(config));
    escribirPwa(dist);
  }
  return { publicados: entradas.length, problemas };
}

/** Manifest, service worker e icono de la PWA del catálogo. */
function escribirPwa(dist) {
  const version = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
  const fuentes = fs.readdirSync(FUENTES_DIR).filter((f) => f.endsWith('.woff2')).map((f) => JSON.stringify(`./fonts/${f}`)).join(', ');
  const sw = fs.readFileSync(path.join(RAIZ, 'plantillas', 'sw.js'), 'utf8').replace('{{VERSION}}', version).replace('{{FUENTES}}', fuentes);
  fs.writeFileSync(path.join(dist, 'sw.js'), sw);
  fs.copyFileSync(path.join(RAIZ, 'public', 'icono.svg'), path.join(dist, 'icono.svg'));
  fs.writeFileSync(path.join(dist, 'manifest.webmanifest'), JSON.stringify({
    name: 'Ditados EDUmind', short_name: 'Ditados', description: 'Dictados de Lingua Galega y Lengua Castellana para primaria',
    start_url: './', scope: './', display: 'standalone', background_color: '#ece9e1', theme_color: '#1a1a1a', lang: 'es',
    icons: [{ src: 'icono.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
  }, null, 2));
}

module.exports = { build, validarTodo, leerDitados, leerConfig };
