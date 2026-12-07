const CLAVE = 'zhora-sonido';
const RUTA = 'assets/audio/';
const VOLUMENES = {
  ambiente: 0.35,
  abrir_lata: 0.7,
  cambio: 0.45,
  clic: 0.3,
  agregar: 0.6,
  abrir_carrito: 0.4,
  pedido: 0.7
};

export function crearSonido(boton) {
  const efectos = {};
  let encendido = false;
  let ambiente = null;
  let fundido = null;

  const cargar = (nombre) => {
    if (!efectos[nombre]) {
      const a = new Audio(RUTA + nombre + '.mp3');
      a.preload = 'auto';
      efectos[nombre] = a;
    }
    return efectos[nombre];
  };

  function sonar(nombre) {
    if (!encendido) return;
    const base = cargar(nombre);
    const a = base.paused || base.ended ? base : base.cloneNode();
    a.volume = VOLUMENES[nombre] ?? 0.5;
    a.currentTime = 0;
    a.play().catch(() => {});
  }

  function fundir(meta, alTerminar) {
    clearInterval(fundido);
    fundido = setInterval(() => {
      const v = ambiente.volume + (meta > ambiente.volume ? 0.02 : -0.03);
      if ((meta > 0 && v >= meta) || (meta === 0 && v <= 0)) {
        ambiente.volume = meta;
        clearInterval(fundido);
        if (alTerminar) alTerminar();
      } else ambiente.volume = Math.max(0, Math.min(1, v));
    }, 50);
  }

  function arrancarAmbiente() {
    if (!ambiente) {
      ambiente = new Audio(RUTA + 'ambiente.mp3');
      ambiente.loop = true;
      ambiente.volume = 0;
    }
    ambiente.play().then(() => fundir(VOLUMENES.ambiente)).catch(() => {});
  }

  function pararAmbiente() {
    if (ambiente && !ambiente.paused) fundir(0, () => ambiente.pause());
  }

  function pintar() {
    boton.setAttribute('aria-pressed', String(encendido));
    boton.setAttribute('aria-label', encendido ? 'Apagar sonido' : 'Encender sonido');
    boton.classList.toggle('is-on', encendido);
  }

  function cambiar(valor) {
    encendido = valor;
    try { localStorage.setItem(CLAVE, encendido ? '1' : '0'); } catch { }
    pintar();
    if (encendido) {
      Object.keys(VOLUMENES).forEach(cargar);
      arrancarAmbiente();
      sonar('abrir_lata');
    } else pararAmbiente();
  }

  boton.addEventListener('click', () => cambiar(!encendido));
  pintar();

  let preferia = false;
  try { preferia = localStorage.getItem(CLAVE) === '1'; } catch { }
  if (preferia) {
    const primerToque = (e) => {
      if (e.target.closest && e.target.closest('#btn-sonido')) return;
      if (!encendido) cambiar(true);
    };
    addEventListener('pointerdown', primerToque, { once: true });
    addEventListener('keydown', primerToque, { once: true });
  }

  document.addEventListener('visibilitychange', () => {
    if (!ambiente || !encendido) return;
    if (document.hidden) ambiente.pause();
    else ambiente.play().catch(() => {});
  });

  document.addEventListener('click', (e) => {
    if (e.target.closest('#btn-sonido')) return;
    if (e.target.closest('[data-add-to-cart]')) return sonar('agregar');
    if (e.target.closest('[data-cart-open]')) return;
    if (e.target.closest('#prev, #next, #dots button, [data-ver3d]')) return;
    if (e.target.closest('button, a, .pres, summary')) sonar('clic');
  });
  document.addEventListener('zhora:cart-open', () => sonar('abrir_carrito'));
  document.addEventListener('zhora:pedido', () => sonar('pedido'));

  return { sonar, encendido: () => encendido };
}
