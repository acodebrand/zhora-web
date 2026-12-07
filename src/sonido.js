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

function crearMotorWeb() {
  const Contexto = window.AudioContext || window.webkitAudioContext;
  if (!Contexto || location.protocol === 'file:') return null;
  const ctx = new Contexto();
  const buffers = {};
  let fuente = null;
  let ganancia = null;

  const buffer = (nombre) => {
    if (!buffers[nombre]) {
      buffers[nombre] = fetch(RUTA + nombre + '.mp3')
        .then((r) => { if (!r.ok) throw new Error(nombre); return r.arrayBuffer(); })
        .then((datos) => new Promise((ok, mal) => ctx.decodeAudioData(datos, ok, mal)));
      buffers[nombre].catch(() => { delete buffers[nombre]; });
    }
    return buffers[nombre];
  };

  const despertar = () => (ctx.state === 'running' ? Promise.resolve() : ctx.resume());

  return {
    precargar: () => Object.keys(VOLUMENES).forEach((n) => buffer(n).catch(() => {})),
    despertar,
    sonar(nombre) {
      despertar().catch(() => {});
      buffer(nombre).then((b) => {
        const s = ctx.createBufferSource();
        const g = ctx.createGain();
        s.buffer = b;
        g.gain.value = VOLUMENES[nombre] ?? 0.5;
        s.connect(g).connect(ctx.destination);
        s.start();
      }).catch(() => {});
    },
    arrancarAmbiente() {
      despertar().catch(() => {});
      if (fuente) {
        ganancia.gain.cancelScheduledValues(ctx.currentTime);
        ganancia.gain.setValueAtTime(ganancia.gain.value, ctx.currentTime);
        ganancia.gain.linearRampToValueAtTime(VOLUMENES.ambiente, ctx.currentTime + 1.2);
        return;
      }
      buffer('ambiente').then((b) => {
        if (fuente) return;
        fuente = ctx.createBufferSource();
        ganancia = ctx.createGain();
        fuente.buffer = b;
        fuente.loop = true;
        ganancia.gain.setValueAtTime(0, ctx.currentTime);
        ganancia.gain.linearRampToValueAtTime(VOLUMENES.ambiente, ctx.currentTime + 1.2);
        fuente.connect(ganancia).connect(ctx.destination);
        fuente.start();
      }).catch(() => {});
    },
    pararAmbiente() {
      if (!fuente) return;
      const f = fuente;
      fuente = null;
      ganancia.gain.cancelScheduledValues(ctx.currentTime);
      ganancia.gain.setValueAtTime(ganancia.gain.value, ctx.currentTime);
      ganancia.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.6);
      f.stop(ctx.currentTime + 0.65);
    },
    pausar: () => ctx.suspend().catch(() => {}),
    reanudar: () => ctx.resume().catch(() => {})
  };
}

function crearMotorBasico() {
  const efectos = {};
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
  const fundir = (meta, alTerminar) => {
    clearInterval(fundido);
    fundido = setInterval(() => {
      const v = ambiente.volume + (meta > ambiente.volume ? 0.02 : -0.03);
      if ((meta > 0 && v >= meta) || (meta === 0 && v <= 0)) {
        ambiente.volume = meta;
        clearInterval(fundido);
        if (alTerminar) alTerminar();
      } else ambiente.volume = Math.max(0, Math.min(1, v));
    }, 50);
  };
  return {
    precargar: () => {},
    despertar: () => Promise.resolve(),
    sonar(nombre) {
      const base = cargar(nombre);
      const a = base.paused || base.ended ? base : base.cloneNode();
      a.volume = VOLUMENES[nombre] ?? 0.5;
      a.currentTime = 0;
      a.play().catch(() => {});
    },
    arrancarAmbiente() {
      if (!ambiente) {
        ambiente = new Audio(RUTA + 'ambiente.mp3');
        ambiente.loop = true;
        ambiente.volume = 0;
        ambiente.addEventListener('ended', () => { ambiente.currentTime = 0; ambiente.play().catch(() => {}); });
      }
      ambiente.play().then(() => fundir(VOLUMENES.ambiente)).catch(() => {});
    },
    pararAmbiente() {
      if (ambiente && !ambiente.paused) fundir(0, () => ambiente.pause());
    },
    pausar() { if (ambiente) ambiente.pause(); },
    reanudar() { if (ambiente) ambiente.play().catch(() => {}); }
  };
}

export function crearSonido(boton) {
  let motor = null;
  let encendido = false;
  const obtenerMotor = () => {
    if (!motor) {
      try { motor = crearMotorWeb(); } catch { motor = null; }
      if (!motor) motor = crearMotorBasico();
    }
    return motor;
  };

  function sonar(nombre) {
    if (!encendido) return;
    obtenerMotor().sonar(nombre);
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
    const m = obtenerMotor();
    if (encendido) {
      m.precargar();
      m.arrancarAmbiente();
      m.sonar('abrir_lata');
    } else m.pararAmbiente();
  }

  boton.addEventListener('click', () => cambiar(!encendido));
  pintar();

  let preferia = false;
  try { preferia = localStorage.getItem(CLAVE) === '1'; } catch { }
  if (preferia) {
    const primerToque = (e) => {
      if (e.target.closest && e.target.closest('#btn-sonido')) return;
      removeEventListener('pointerdown', primerToque);
      removeEventListener('keydown', primerToque);
      if (!encendido) cambiar(true);
    };
    addEventListener('pointerdown', primerToque);
    addEventListener('keydown', primerToque);
  }

  addEventListener('pointerdown', () => {
    if (encendido && motor) motor.despertar().then(() => motor.arrancarAmbiente()).catch(() => {});
  }, { passive: true });

  document.addEventListener('visibilitychange', () => {
    if (!motor || !encendido) return;
    if (document.hidden) motor.pausar();
    else {
      motor.reanudar();
      motor.arrancarAmbiente();
    }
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
