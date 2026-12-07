import { crearEscena } from './scene.js';
import { armarPagina } from './ui.js';
import { initCart } from './cart.js';
import { crearSonido } from './sonido.js';
import productos from './productos.json';
import fresa from '../sitio/assets/img/latas/fresa.webp';
import kiwi from '../sitio/assets/img/latas/kiwi.webp';
import cereza from '../sitio/assets/img/latas/cereza.webp';
import pina from '../sitio/assets/img/latas/pina.webp';

const $ = (s, el = document) => el.querySelector(s);

function prepararDatos() {
  const texturas = { fresa, kiwi, cereza, pina };
  for (const s of productos.sabores) {
    s.textura = texturas[s.id];
    s.mini = new URL(s.mini, location.href).href;
  }
  return productos;
}

function soportaWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch { return false; }
}

function ocultarCarga() {
  const l = $('#loader');
  l.classList.add('is-out');
  setTimeout(() => l.remove(), 900);
  document.documentElement.classList.add('listo');
}

async function iniciar() {
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  if (!location.hash) scrollTo(0, 0);
  const datos = prepararDatos();
  const barra = $('#loader-bar');
  const pct = $('#loader-pct');
  const progreso = (p) => {
    barra.style.transform = `scaleX(${p})`;
    pct.textContent = Math.round(p * 100);
  };

  let escena = null;
  if (soportaWebGL()) {
    try {
      escena = crearEscena($('#escena'), datos.sabores, progreso);
    } catch (e) {
      console.warn('Sin 3D:', e);
      escena = null;
    }
  }
  if (!escena) document.documentElement.classList.add('sin-3d');

  const sonido = crearSonido($('#btn-sonido'));
  const pagina = armarPagina(datos, escena, sonido);

  initCart(datos);

  const arrancar = () => {
    progreso(1);
    ocultarCarga();
    if (escena) escena.iniciar();
    pagina.entrada();
  };

  if (escena) {
    let arrancado = false;
    const unaVez = () => { if (!arrancado) { arrancado = true; arrancar(); } };
    escena.listo.then(unaVez);
    setTimeout(unaVez, 8000);
  } else {
    arrancar();
  }
}

iniciar().catch((e) => {
  console.error(e);
  const t = $('#loader .loader__txt');
  if (t) t.textContent = 'No se pudo cargar la página. Recárgala, por favor.';
});

