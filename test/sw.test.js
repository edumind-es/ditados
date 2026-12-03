'use strict';
// Safari pide el audio siempre a trozos (cabecera Range) y no lo reproduce si recibe el fichero entero.
// Con conexión, el service worker no interviene en esas peticiones; sin conexión, contesta con el trozo exacto (206)
// cortado de la copia guardada.
// La plantilla se ejecuta aquí con una caché y una red de mentira: no hace falta navegador.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ORIGEN = 'https://ditados.example';
const MP3 = Uint8Array.from({ length: 100 }, (_, i) => i);   // «fichero» de 100 bytes: cada byte vale su posición

/** Carga plantillas/sw.js con una caché que contiene las rutas dadas, con o sin conexión. Devuelve cómo pedirle cosas y qué fue a la red. */
function cargarSw(enCache = {}, conexion = false) {
  const oyentes = {}; const aLaRed = [];
  const contexto = {
    URL, Response, Request, Headers, Promise,
    location: { origin: ORIGEN },
    navigator: { onLine: conexion },
    self: { addEventListener: (tipo, f) => { oyentes[tipo] = f; } },
    caches: {
      match: async (pet) => {
        const datos = enCache[new URL(pet.url).pathname];
        return datos ? new Response(datos, { headers: { 'Content-Type': 'audio/mpeg' } }) : undefined;
      },
      open: async () => ({ put: async () => {} }),
    },
    fetch: async (pet) => { aLaRed.push(pet); return new Response('de la red', { status: pet.headers.has('range') ? 206 : 200 }); },
  };
  const codigo = fs.readFileSync(path.join(__dirname, '..', 'plantillas', 'sw.js'), 'utf8').replace('{{VERSION}}', 'prueba').replace('{{FUENTES}}', '');
  vm.runInNewContext(codigo, contexto);
  const pedir = (ruta, rango) => {
    let respuesta;
    oyentes.fetch({ request: new Request(ORIGEN + ruta, rango ? { headers: { Range: rango } } : {}), respondWith: (p) => { respuesta = p; } });
    return respuesta;
  };
  return { pedir, aLaRed, rangoPedido: contexto.rangoPedido };
}

test('se entiende cada forma de pedir un trozo', () => {
  const { rangoPedido } = cargarSw();
  const r = (cab) => { const x = rangoPedido(cab, 100); return x && (x.vale ? [x.ini, x.fin] : 'fuera'); };
  assert.deepEqual(r('bytes=0-1'), [0, 1]);
  assert.deepEqual(r('bytes=10-'), [10, 99]);
  assert.deepEqual(r('bytes=-5'), [95, 99]);            // los últimos 5
  assert.deepEqual(r('bytes=90-500'), [90, 99]);        // el final se ajusta al tamaño
  assert.equal(r('bytes=100-'), 'fuera');
  assert.equal(r('bytes=-0'), 'fuera');
  assert.equal(r('bytes=0-1,5-6'), null);               // varios trozos: no se atiende
  assert.equal(r('otra cosa'), null);
});

test('con conexión el service worker no interviene en las peticiones de un trozo', () => {
  const { pedir, aLaRed } = cargarSw({ '/a.mp3': MP3 }, true);
  // no llama a respondWith: el navegador va directo al servidor, esté o no guardado el fichero
  assert.equal(pedir('/a.mp3', 'bytes=0-1'), undefined);
  assert.equal(pedir('/otro.mp3', 'bytes=0-1'), undefined);
  assert.equal(aLaRed.length, 0);
});

test('sin conexión, un trozo de un audio guardado se contesta con 206 y solo esos bytes', async () => {
  const { pedir, aLaRed } = cargarSw({ '/es-01/audio/a.mp3': MP3 });
  // Safari empieza siempre pidiendo los dos primeros bytes
  const r = await pedir('/es-01/audio/a.mp3', 'bytes=0-1');
  assert.equal(r.status, 206);
  assert.equal(r.headers.get('Content-Range'), 'bytes 0-1/100');
  assert.equal(r.headers.get('Content-Length'), '2');
  assert.equal(r.headers.get('Content-Type'), 'audio/mpeg');
  assert.deepEqual([...new Uint8Array(await r.arrayBuffer())], [0, 1]);
  const resto = await pedir('/es-01/audio/a.mp3', 'bytes=40-');
  assert.equal(resto.headers.get('Content-Range'), 'bytes 40-99/100');
  assert.equal((await resto.arrayBuffer()).byteLength, 60);
  assert.equal(aLaRed.length, 0);
});

test('sin conexión, un trozo fuera del fichero guardado se contesta con 416', async () => {
  const { pedir } = cargarSw({ '/a.mp3': MP3 });
  const r = await pedir('/a.mp3', 'bytes=500-');
  assert.equal(r.status, 416);
  assert.equal(r.headers.get('Content-Range'), 'bytes */100');
});

test('sin conexión y sin copia guardada, la petición del trozo se intenta en la red sin tocar', async () => {
  const { pedir, aLaRed } = cargarSw();
  const r = await pedir('/a.mp3', 'bytes=0-1');
  assert.equal(r.status, 206);
  assert.equal(aLaRed.length, 1);
  assert.equal(aLaRed[0].headers.get('range'), 'bytes=0-1');
});

test('sin cabecera Range todo sigue como antes: la copia entera', async () => {
  const { pedir, aLaRed } = cargarSw({ '/a.mp3': MP3 }, true);
  const r = await pedir('/a.mp3');
  assert.equal(r.status, 200);
  assert.equal((await r.arrayBuffer()).byteLength, 100);
  assert.equal(aLaRed.length, 0);
});
