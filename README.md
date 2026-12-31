# Dictados EDUmind

[![Dictados EDUmind. Corrige el dictado. Sin tachar en rojo.](docs/capturas/portada.jpg)](https://dictados.edumind.es)

Dictados listos para proyectar, escuchar, imprimir y corregir, en castellano y en gallego.
Van de 1.º de Primaria a 4.º de ESO. Se abren en el navegador y no piden cuenta.

**[Abrir Dictados](https://dictados.edumind.es)** · [Tus datos](#dónde-están-los-datos) · [Escribir a Luis](mailto:contacto@edumind.es)

## Dar un dictado

![Se elige un texto, suena trozo a trozo y al corregir una palabra explica por qué lleva tilde](docs/capturas/dictar-y-corregir.gif)

Eliges un texto y suena trozo a trozo, con tiempo para escribir. Al corregir, tocas una palabra y explica por qué se escribe así.
En la imagen el tiempo va acelerado y no se oye el audio.

## Así es por dentro

| | |
|---|---|
| [![Tabla con los dictados de cada curso y lengua](docs/capturas/mapa.png)](docs/capturas/mapa.png)<br>**Catálogo**<br>Por curso, lengua, regla o tipo de texto. | [![Trozo 5 de 11, con el aviso Escribe ahora](docs/capturas/escribo.png)](docs/capturas/escribo.png)<br>**Dictado**<br>Cada trozo suena dos veces. Tú decides el tiempo y la velocidad. |
| [![Texto con las palabras clave numeradas](docs/capturas/claves.png)](docs/capturas/claves.png)<br>**Corrección**<br>Solos o en pareja, con las palabras difíciles marcadas. | [![Cinco pasos para pensar sobre los errores](docs/capturas/pienso.png)](docs/capturas/pienso.png)<br>**Pienso**<br>Separan el despiste de lo que todavía no saben. |
| [![Ficha del dictado, por las dos caras](docs/capturas/impresa.png)](docs/capturas/impresa.png)<br>**Ficha en papel**<br>Dos caras, y también en A3 o con letra grande. | [![Un texto propio con siete palabras marcadas](docs/capturas/rapido.png)](docs/capturas/rapido.png)<br>**Dictado rápido**<br>Pegas tu texto, marcas palabras y ya lo puedes proyectar. |

Los nombres y los datos de las capturas son inventados.

## Qué más hace

- **Ofrece varios textos para la misma regla**, y eliges el que mejor le va a tu clase.
- **Relaciona cada dictado con el currículo** de Galicia, con lo que se puede observar y evaluar.
- **Deja elegir la voz**, en castellano y en gallego.
- **Funciona sin conexión** si guardas antes el dictado, o si lo descargas y lo llevas en un lápiz de memoria.
- **Prepara un dictado repetido y un cuaderno de reglas** para imprimir.

## Antes de llevarlos a clase

Hay 33 dictados con 132 textos. Solo algunos de 6.º se han usado ya en el aula. La mayoría se escribió con ayuda de IA y el autor decidió publicarlos sin haberlos probado aún con alumnado: léelos antes. Si ves un error, [avisa](https://github.com/edumind-es/ditados/issues).

## Dónde están los datos

El alumnado no escribe nada en la web, no tiene cuenta y no se guarda ningún dato suyo. No hay estadísticas de uso.

Lo que pegas en «Dictado rápido» se queda en tu navegador y no se envía. Tiene un riesgo: **si borras los datos del navegador, pierdes el borrador**. Descarga la presentación cuando la termines. Y no pongas nombres reales de tu clase en los textos.

## ¿Qué necesitas?

| Tu caso | Ve aquí |
|---|---|
| Quiero un dictado para mañana | [Abre el catálogo](https://dictados.edumind.es), elige curso y lengua, y pulsa «Presentación proyectable» |
| Tengo mi propio texto | [Dictado rápido](https://dictados.edumind.es/rapido/) |
| No tengo proyector | Descarga la ficha en PDF y díctalo tú |
| No me funciona internet en el aula | Pulsa «Guardar este dictado para usarlo sin conexión» o descarga el paquete |
| Tengo alumnado con baja visión | Ficha en A3 o en A4 con letra grande |
| Doy clase fuera de Galicia | Los textos en castellano sirven igual. Los criterios que se citan son los de Galicia |
| Algo falla o no se entiende | [Cuéntalo aquí](https://github.com/edumind-es/ditados/issues), sin datos de alumnado |

## ¿Puedo usarla en mi clase?

Sí. Es gratis y no tienes que pedir permiso. Úsala con tu alumnado y compártela con tu claustro y con quien quieras.

**¿Puedo adaptarla?** También. Si publicas tu versión, mantén la misma licencia libre y cita el original.

**¿Y el logo de EDUmind?** Déjalo tal cual. Puedes usar la app y compartirla gratis con su nombre y su logo, sin pedir permiso ni deber nada. Si la modificas y publicas tu versión, ponle [otro nombre y otro logo](TRADEMARKS.md), para que se sepa que es tuya. Si quieres vender algo con la marca EDUmind, escríbeme antes.

Los textos, las fichas y los audios puedes copiarlos, adaptarlos y compartirlos si citas el origen y mantienes la misma licencia, [CC BY-SA 4.0](LICENSE-CONTENT.md).

Las voces son de otros proyectos, como Proxecto Nós (Universidade de Santiago de Compostela) para el gallego. Los créditos completos están más abajo, en «Voces y licencias».

Dictados EDUmind es un proyecto personal, no un producto oficial de ninguna administración.

**EDUmind® · Luis Vilela Acuña**

<sub>[Software libre](LICENSE): AGPL-3.0 o posterior, o EUPL-1.2, a tu elección. EDUmind® es marca registrada; puedes compartir gratis la app original con su nombre y su logo.</sub>

<details>
<summary><b>Para quien programa</b></summary>

### Qué se genera

De cada dictado (un JSON en `contenido/`) se generan:

- **Presentación proyectable**: un HTML autónomo con las fuentes y el audio dentro, que funciona sin conexión. Cinco pasos (Preparo, Escucho, Escribo, Corrijo, Pienso), selector de texto, dictado trozo a trozo, dos modos de corrección, palabras clave numeradas con su explicación y botón de accesibilidad.
- **Ficha de dos caras** (PDF) y **dictado repetido** (PDF), negro sobre blanco, Atkinson Hyperlegible a 14 pt. La compilación comprueba que la ficha ocupa exactamente dos páginas.
- **Textos para el docente** y **Markdown de importación en MiClase**, uno por opción.
- **Ficha en A3 y en A4 con letra grande** para alumnado con baja visión, y **tarjeta y cuaderno de reglas** por lengua.
- **Paquete sin conexión** (ZIP) por dictado, para el NAS o un lápiz USB, con la presentación, los impresos y el kit.
- **Catálogo** con un mapa de niveles (de 1.º de primaria a 4.º de ESO, por lengua), filtros por lengua, curso, tema, etiqueta y tipo de texto, y vista previa de cada texto con sus palabras clave antes de abrir la presentación; instalable como PWA: lo que se visita queda disponible sin conexión y hay un botón para guardar un dictado entero.
- **Elección de voz**: la página `/voces/` deja escuchar las mismas frases en cada voz publicada y elegir una por lengua; la ficha de cada dictado tiene además su propio selector. La elección se guarda solo en el navegador del docente y decide qué presentación se abre y con qué voz se escucha cada texto.
- **Dictado rápido** (`/rapido/`, público): el docente pega un texto, elige lengua y curso, acepta o retoca los trozos propuestos, marca las palabras clave con un clic y la presentación de cinco pasos se genera en su propio navegador (voz del navegador, fuentes dentro, descargable). No se envía ni se guarda nada en el servidor: el borrador vive solo en ese navegador. Usa exactamente el mismo código que la compilación, empaquetado por `src/navegador.js`.
- **Editor del autor** (`/editor/`, detrás de Authentik): clic en el texto para elegir las palabras clave, segmentación propuesta y editable, validación en vivo, lista de comprobación normativa, audio por trozo con regeneración y elección de voz, y flujo borrador → revisado → publicado que lanza la generación.

Solo llegan a la web los dictados con `estado: publicado`, y nada se publica sin el bloque `revision` (fecha, revisor y fuentes).

### Cómo se usa

Requisitos en el servidor: Node 22, ffmpeg, `pdfinfo` (poppler), el Chromium de Playwright en `~/.cache/ms-playwright`, los motores de voz (Kokoro en `.cache/tts-venv` para castellano y aHoTTS de `edumind_escribe` para gallego) y LibreOffice Writer sin interfaz (ODT). No hay dependencias de npm.

```bash
node bin/ditados.js validar          # valida todos los dictados y explica los errores en lenguaje llano
node bin/ditados.js build            # compila la web completa en dist/ (con audio y PDF)
node bin/ditados.js build --sin-audio --sin-pdf   # compilación rápida para probar el catálogo
node bin/ditados.js build --solo gl-02            # un solo dictado
DITADOS_LANGUAGETOOL_URL=http://127.0.0.1:8010 node bin/ditados.js corregir   # corrector automático
DITADOS_SIN_AUTH=1 node bin/ditados.js servir     # editor en http://127.0.0.1:9170/editor/ (solo en local; en producción va con Authentik)
npm test                             # validaciones, marcado, contraste y páginas de la ficha
NODE_PATH=/var/www/edumind_miclase/node_modules node herramientas/comprobar_web.js   # errores JS, 390 px, teclado, terceros
```

El audio se guarda en `.cache/audio/<id>/<voz>/` y se reutiliza en cada compilación. Cada carpeta lleva un `huellas.json` con la huella del texto de cada clip: si cambias un texto o sus trozos, solo se vuelve a generar lo que cambió (para regenerar una voz entera basta con borrar su carpeta). Los trozos no se sintetizan sueltos: se sintetiza la frase entera y se corta por el medio de sus pausas (`src/trocear.js`), para que la entonación siga de un trozo al siguiente; donde no hay una pausa inequívoca no se corta y cada lado se sintetiza por separado, de modo que nunca queda una palabra partida. En `contenido/config.json`, `voces.<lengua>.publicadas` son las voces que se compilan para que el docente elija (cada una multiplica el audio y añade una presentación por dictado en `voz-<voz>/`); `disponibles` son las que puede usar el autor en el editor.

Variables opcionales: `DITADOS_CHROME` (ruta de Chromium), `DITADOS_AHOTTS` (carpeta de aHoTTS), `DITADOS_KOKORO_PYTHON` (Python del entorno con Kokoro), `DITADOS_PYTHON_HF` (Python con `huggingface_hub` para descargar voces), `DITADOS_VOCES` (caché de voces), `DITADOS_AUDIO` (caché de audio).

### Continuar el proyecto

Este repositorio es la fuente completa: no hay nada privado que haga falta para compilar, probar o publicar la web. Las rutas de `/var/www/…` que aparecen en el código y en `docs/` son solo los valores por defecto del servidor de EDUmind y se cambian con las variables de arriba.

Por niveles, de menos a más:

1. **Solo Node 22**: `npm test` y `node bin/ditados.js build --sin-audio --sin-pdf` generan el catálogo, las presentaciones (con la voz del navegador) y el dictado rápido. Es lo que hace la integración continua en cada PR.
2. **Con audio**: hace falta ffmpeg y un motor por lengua.
   - Castellano: [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0), voces `dora` (por defecto), `santa` y `alex`. Se instala en un entorno Python aparte, sin tarjeta gráfica: `python3 -m venv .cache/tts-venv && .cache/tts-venv/bin/pip install torch --index-url https://download.pytorch.org/whl/cpu && .cache/tts-venv/bin/pip install kokoro espeakng-loader phonemizer-fork soundfile`. El modelo (unos 330 MB) se descarga de Hugging Face la primera vez. Otro entorno: `DITADOS_KOKORO_PYTHON`.
   - Castellano, voces `sharvard` y `davefx`: [Piper](https://github.com/OHF-Voice/piper1-gpl) (GPL-3.0), en el mismo entorno: `.cache/tts-venv/bin/pip install piper-tts` y `.cache/tts-venv/bin/python -m piper.download_voices es_ES-sharvard-medium es_ES-davefx-medium --download-dir .cache/voces/piper`. Otro entorno: `DITADOS_PIPER_PYTHON`.
   - Gallego: clona [aHoTTS](https://github.com/hitz-zentroa/aHoTTS) (HiTZ, UPV/EHU) y apunta `DITADOS_AHOTTS` a esa carpeta. Las voces (`brais`, `celtia`, `sabela`, `icia`, `iago`, `paulo`) se descargan de Hugging Face (`HiTZ/TTS-<lengua>_<voz>`) con el Python de `DITADOS_PYTHON_HF`. Las voces castellanas de aHoTTS (`laura`, `alejandro`) siguen disponibles, pero se entienden peor.
3. **Con PDF y ODT**: Chromium (por ejemplo, `npx playwright install chromium`, o `DITADOS_CHROME`), `pdfinfo` de poppler y LibreOffice Writer sin interfaz.
4. **Editor del autor**: `node bin/ditados.js servir` detrás de cualquier proxy que autentique y pase el usuario en la cabecera `X-Authentik-Username` (ver `docs/DESPLIEGUE.md`; Authentik es la opción de EDUmind, no un requisito).

La comprobación con navegador real necesita Playwright accesible por `NODE_PATH` (en EDUmind se toma de otro proyecto; fuera, basta un `npm i -g playwright`).

Para proponer cambios: `CONTRIBUTING.md`. Para avisar de un fallo de seguridad: `SECURITY.md`. Para hacer tu propia versión: bifurca el repositorio, cambia lo que quieras y publica `dist/` en cualquier hosting estático. Puedes usarlo tal cual, con el nombre EDUmind incluido; solo si publicas una versión modificada como servicio propio, dale un nombre que la distinga de la oficial (ver `TRADEMARKS.md`).

### Formato de un dictado

Ver `contenido/gl-02.json` como ejemplo completo y `contenido/config.json` para los parámetros por curso (rango de palabras, número de palabras clave, tamaño de los trozos y renglones de la ficha), los tipos de texto y las voces. Cada dictado lleva `tema` (la regla o el contenido que trabaja), nunca el nombre de una unidad didáctica: el catálogo es público. Las validaciones viven en `src/validar.js`:

- los trozos (`segmentos`), unidos con un espacio, reproducen exactamente el texto;
- cada palabra clave (`foco.p`) aparece literalmente en el texto;
- el texto tiene las palabras y las palabras clave que marca el curso (6.º: de 60 a 90 palabras y de 10 a 18 claves; 1.º: de 20 a 35 y de 4 a 8). Los cursos son `1`…`6` (primaria) y `1eso`…`4eso` (secundaria); los rangos de ESO son una propuesta de partida todavía sin probar en aula;
- no se pasa a «revisado» ni a «publicado» sin fecha, revisor y fuentes, ni sin el bloque `curriculo`;
- los criterios y contenidos de `curriculo` existen en el currículo de ese curso y esa lengua.

El bloque `curriculo` de cada dictado lleva `criterios` (códigos de criterios de evaluación: `CE6.6`), `contenidos` (códigos de contenidos: `B6.10`) y `evaluar` (de 2 a 5 frases con lo que se puede observar y evaluar en el propio dictado). El catálogo y los textos del docente muestran el enunciado completo. El currículo está en `contenido/curriculo/gl.json` y `es.json`: primaria (Decreto 155/2022) y ESO (Decreto 156/2022) de Galicia, generado con `herramientas/importar_curriculo.py` a partir de hojas de cálculo (solo hace falta `openpyxl` para regenerarlo, no para usar el programa). En primaria el decreto no numera los contenidos: el código es su orden dentro del bloque.

### Estructura

```
contenido/      dictados (JSON), config.json y curriculo/ (currículo por lengua y curso)
src/            validar, marcar, generadores (presentación, impresos, docente, catálogo, dictado rápido), navegador (paquete JS), pdf, audio, build
plantillas/     presentacion.html, impreso.html, rapido.html, editor.html, lamina.css
public/fonts/   Fraunces, Space Grotesk, Atkinson Hyperlegible, Archivo, JetBrains Mono (OFL), alojadas aquí
test/           pruebas con node:test
herramientas/   migración del prototipo, comprobación de la web, prototipo original de referencia
docs/           Fase 0, decisiones y despliegue (nginx, Authentik, systemd del editor)
dist/           salida compilada (no se versiona)
```

### Dictados incluidos

33 dictados publicados, con 132 textos: de 1.º a 6.º de Primaria y de 1.º a 4.º de ESO, en las dos lenguas. Cuatro dictados de 6.º (`es-01`, `es-02`, `gl-01` y `gl-02`) se usaron en el aula en octubre de 2026, aunque a `es-01` y `gl-01` se les añadieron después textos nuevos. Los textos añadidos en noviembre se escribieron en su mayoría con ayuda de IA y los publicó el autor; siguen pendientes de uso en el aula. El detalle está en el bloque `revision` de cada dictado.

### ODT y corrector

- Los ODT (ficha, dictado repetido, tarjeta y cuaderno) se generan con LibreOffice Writer sin interfaz, instalado el 2026-10-21. Son versiones editables; la referencia de maquetación es el PDF.
- LanguageTool corre en el contenedor `dictados-languagetool` (`deploy/languagetool/docker-compose.yml`, solo en `127.0.0.1:8010`). `node bin/ditados.js corregir` lo pasa por todos los dictados; el editor lo usa con `DITADOS_LANGUAGETOOL_URL`. Filtra el ruido (letras sueltas, palabras citadas entre comillas latinas) y sigue siendo una ayuda: la revisión humana contra la RAG y la RAE es obligatoria.

### Lo que falta

- El editor en producción detrás de Authentik (ver `docs/DESPLIEGUE.md`).

### Revisión de la voz (modo docente)

Añadiendo `?revisar=1` a la dirección de una presentación aparece, al final de la página, un panel solo para el docente: cada trozo con un botón «Escuchar» y otro «Reportar». Cada aviso guarda el texto exacto, el texto que recibió el motor, la voz, la velocidad, el modelo (de `voces.<lengua>.modelos` en `contenido/config.json`), la fecha, el tipo de fallo (pronunciación, entonación, pausa u otro) y un comentario. Los avisos se guardan solo en el navegador (`localStorage`, clave `ditados.avisos`), no se envían a ningún sitio y no llevan datos del alumnado. Desde el mismo panel se exportan en CSV y en un informe Markdown en gallego, agrupado por tipo de fallo, pensado para el equipo de tecnologías del habla del Proxecto Nós. La velocidad que se anota es la elegida en el paso «Escribo».

### Voces y licencias

- Gallego: voces del Proxecto Nós (Universidade de Santiago de Compostela), modelo Apache 2.0, sintetizadas con aHoTTS (HiTZ, UPV/EHU). Se reconoce al Proxecto Nós en el pie de cada presentación.
- Castellano: voz Alejandro de aHoTTS (HiTZ y Aholab, UPV/EHU), modelo Apache 2.0 entrenado con datos CC BY 4.0 (Multilingual LibriSpeech, LibriVox). La voz Laura procede de un corpus de pago de ELRA y **no se usa** hasta tener confirmación escrita de HiTZ.
- Castellano, además: voces Dora, Santa y Alex de Kokoro-82M (hexgrad, Apache 2.0) y voces Sharvard (corpus CC BY 3.0) y Davefx (grabaciones CC0) de Piper (GPL-3.0); la pronunciación la hace espeak-ng (GPL-3.0). Los motores solo se ejecutan al compilar; lo que se publica es el audio.
- Cada voz ofrecida lleva su crédito en el pie de la ficha y de la presentación.
- Si no hay audio, la presentación usa la voz del navegador.

### Documentos

[CONTRIBUTING.md](CONTRIBUTING.md) · [DESPLIEGUE.md](docs/DESPLIEGUE.md) · [SECURITY.md](SECURITY.md)

</details>
