'use strict';
// Los trozos se cortan de la frase entera solo donde hay una pausa inequívoca. No necesita motor de voz ni ffmpeg:
// las ondas de prueba son tonos con silencios en medio, con la duración proporcional a las letras de cada parte.
const test = require('node:test');
const assert = require('node:assert/strict');
const { agruparFrases, textoUnidad, sitiosDePausa, silencios, elegirCortes, trocear, FS } = require('../src/trocear');
const { huellaDe } = require('../src/audio');

/** Onda hecha de tramos: un número positivo son segundos de tono; uno negativo, segundos de silencio. */
function onda(...tramos) {
  const total = tramos.reduce((s, t) => s + Math.abs(t), 0);
  const x = new Float32Array(Math.round(total * FS)); let pos = 0;
  for (const t of tramos) {
    const n = Math.round(Math.abs(t) * FS);
    if (t > 0) for (let i = 0; i < n; i++) x[pos + i] = 0.5 * Math.sin(2 * Math.PI * 220 * i / FS);
    pos += n;
  }
  return x;
}
const cerca = (a, b, margen = 0.03) => assert.ok(Math.abs(a - b) <= margen, `${a} no está cerca de ${b}`);

test('un trozo que acaba en puntuación fuerte cierra la frase', () => {
  const seg = ['Querida abuela:', 'Esta semana hemos aprendido', 'que España es plurilingüe.', 'el catalán, el euskera…', '¡Qué ganas', 'de verte!', 'Un abrazo'];
  assert.deepEqual(agruparFrases(seg), [[0], [1, 2], [3], [4, 5], [6]]);
  assert.deepEqual(agruparFrases(['Dijo: «¡Ven!».', 'Y vino']), [[0], [1]]);
});

test('las fronteras sin signo reciben una coma solo para el motor', () => {
  assert.equal(textoUnidad(['Esta semana hemos aprendido', 'que España es plurilingüe.']), 'Esta semana hemos aprendido, que España es plurilingüe.');
  assert.equal(textoUnidad(['En otoño,', 'el castaño deja caer los erizos.']), 'En otoño, el castaño deja caer los erizos.');
  // una parte que no cierra la frase lleva coma al final: el tono no cae como en un punto
  assert.equal(textoUnidad(['¡Qué ganas tengo de verte'], false), '¡Qué ganas tengo de verte,');
  assert.equal(textoUnidad(['y contártelo todo!'], true), 'y contártelo todo!');
});

test('los sitios de pausa son las comas de dentro y las fronteras, en orden', () => {
  const s = sitiosDePausa(['en la maleta, ropa de abrigo', 'y un bañador.']);
  assert.deepEqual(s.map((x) => x.frontera), [false, true]);
  assert.deepEqual(s.map((x) => x.pos), [10, 22]);
});

test('se detectan los silencios de dentro y los bordes de la voz', () => {
  const s = silencios(onda(-0.2, 1.0, -0.15, 1.0, -0.3));
  cerca(s.ini, 0.2); cerca(s.fin, 2.35);
  assert.equal(s.tramos.length, 1);
  cerca(s.tramos[0].ini, 1.2); cerca(s.tramos[0].fin, 1.35);
});

test('una frontera con su pausa se corta por el medio del silencio', () => {
  // dos partes de 10 letras: 1 s de voz cada una y 150 ms de pausa
  const r = trocear(onda(1.0, -0.15, 1.0), ['aaaaa aaaaa', 'bbbbb bbbbb.']);
  assert.equal(r.falla, undefined);
  assert.equal(r.piezas.length, 2);
  cerca(r.piezas[0].length / FS, 1.0, 0.1); cerca(r.piezas[1].length / FS, 1.0, 0.1);
  assert.ok(Number.isFinite(r.ganancia));
});

test('sin pausa en la frontera no se corta: se avisa de la parte tras la que falta', () => {
  assert.deepEqual(elegirCortes(['aaaaa aaaaa', 'bbbbb bbbbb.'], silencios(onda(2.0))), { falla: 0 });
  // tres partes: la primera frontera tiene pausa y la segunda no
  assert.deepEqual(elegirCortes(['aaaaa aaaaa', 'bbbbb bbbbb', 'ccccc ccccc.'], silencios(onda(1.0, -0.15, 2.0))), { falla: 1 });
});

test('una oclusión corta no vale como pausa', () => {
  assert.deepEqual(elegirCortes(['aaaaa aaaaa', 'bbbbb bbbbb.'], silencios(onda(1.0, -0.05, 1.0))), { falla: 0 });
});

test('si el silencio puede ser el de una coma vecina, no se corta', () => {
  // «…esperábamos, hojeé | una novela…»: la coma de dentro está a 5 letras de la frontera y solo hay un silencio
  const partes = ['Mientras esperábamos, hojeé', 'una novela de misterio.'];
  assert.deepEqual(elegirCortes(partes, silencios(onda(1.45, -0.12, 1.7))), { falla: 0 });
});

test('la coma de dentro con su propia pausa no confunde a una frontera lejana', () => {
  // «En la mochila, | …» no: aquí la coma va tras 10 letras y la frontera tras 30
  const partes = ['aaaaa aaaaa, bbbbb bbbbb ccccc ccccc', 'ddddd ddddd.'];
  const r = elegirCortes(partes, silencios(onda(1.0, -0.12, 2.0, -0.15, 1.0)));
  assert.equal(r.falla, undefined);
  cerca(r.cortes[0], 1.0 + 0.12 + 2.0 + 0.075);
});

test('la huella de un clip cambia con el texto y con la voz', () => {
  assert.equal(huellaDe('brais', 'O polbo'), huellaDe('brais', 'O polbo'));
  assert.notEqual(huellaDe('brais', 'O polbo'), huellaDe('brais', 'O polbo.'));
  assert.notEqual(huellaDe('brais', 'O polbo'), huellaDe('celtia', 'O polbo'));
});
