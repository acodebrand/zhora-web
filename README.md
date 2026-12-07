# ZHORA エネルギー · Tienda web 3D

Página web 3D de la bebida energética **ZHORA** (Fresa, Kiwi, Cereza y Piña), hecha para el concurso **WebCraft UNIREM**.

**Verla en línea:** https://acodebrand.github.io/zhora-web/

## Qué trae

- Latas en 3D con Three.js: carrusel de sabores, historia con scroll y desfile de latas.
- Animaciones con GSAP + ScrollTrigger y scroll suave con Lenis.
- Tienda con carrito (lata, pack de 4 y caja de 12), cupón `ZHORA10` y envío gratis desde $499.
- El pedido se confirma por WhatsApp con el resumen listo.
- Efectos de sonido y música ambiente creados con ElevenLabs (botón de bocina en el menú).
- Información nutrimental y sellos NOM-051 tomados de la etiqueta.
- Diseño responsivo para celular, tablet y compu; accesible con teclado.

## Cómo abrirla

- Doble clic en `sitio/index.html`, o
- `sitio/INICIAR.bat` (levanta un servidor local en `http://localhost:8080`).

## Estructura

```
sitio/            la página que se entrega
  index.html
  assets/css      estilos y fuentes
  assets/js       config.js (número de WhatsApp) y zhora.js (todo el código junto)
  assets/img      logo y etiquetas de las latas
  assets/audio    sonidos
  assets/vendor   GSAP, ScrollTrigger y Lenis
src/              código fuente
  main.js         arranque
  scene.js        escena 3D y latas
  ui.js           animaciones, navegación, tienda y secciones
  cart.js         carrito y pedido por WhatsApp
  sonido.js       efectos y música ambiente
  productos.json  sabores, precios y presentaciones
construir.mjs     junta el código con esbuild
```

## Modificar el código

```
npm install
npm run construir
```

`npm run vigilar` reconstruye solo cada que guardas un cambio en `src/`.

## Tecnologías

HTML5, CSS3, JavaScript (ES modules), Three.js, GSAP, Lenis, esbuild, ElevenLabs (sonidos).
