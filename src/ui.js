import { CONFIG } from './config.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const dinero = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });
const dineroExacto = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
const escapar = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reducir = matchMedia('(prefers-reduced-motion: reduce)').matches;

const lataCSS = (s, extra = '') =>
  `<div class="lata ${extra}" style="--img:url(${s.mini});--c:${s.color}" aria-hidden="true"><span class="lata__brillo"></span></div>`;

export function armarPagina(datos, escena, sonido) {
  const { sabores, presentaciones } = datos;
  const raiz = document.documentElement;
  const gsap = window.gsap;
  const ST = window.ScrollTrigger;
  gsap.registerPlugin(ST);
  ST.config({ ignoreMobileResize: true });
  const esMovil = matchMedia('(max-width: 820px)').matches;

  let lenis = null;
  if (!reducir && window.Lenis) {
    lenis = new window.Lenis({ lerp: 0.1, wheelMultiplier: 0.9 });
    lenis.on('scroll', ST.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    new MutationObserver(() => {
      if (raiz.classList.contains('cart-abierto') || raiz.classList.contains('menu-abierto')) lenis.stop(); else lenis.start();
    }).observe(raiz, { attributes: true, attributeFilter: ['class'] });
  }
  const irA = (destino) => {
    const el = typeof destino === 'string' ? $(destino) : destino;
    if (!el) return;
    if (lenis) lenis.scrollTo(el, { offset: -70, duration: 1.4 });
    else el.scrollIntoView({ behavior: reducir ? 'auto' : 'smooth' });
  };
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.getAttribute('href') === '#') return;
    const el = $(a.getAttribute('href'));
    if (!el) return;
    e.preventDefault();
    cerrarMenu();
    irA(el);
    history.replaceState(null, '', a.getAttribute('href'));
  });

  const header = $('#header');
  const btnMenu = $('#btn-menu');
  const nav = $('#nav');
  const progresoScroll = $('#progreso-scroll');
  const barraCompra = $('#barra-compra');
  let enCarrito = 0;
  const enlacesNav = $$('a', nav);
  const seccionesNav = enlacesNav.map((a) => $(a.getAttribute('href'))).filter(Boolean);

  function actualizarBarraCompra() {
    const mostrar = enCarrito > 0 && scrollY > innerHeight * 0.6 && !raiz.classList.contains('cart-abierto');
    barraCompra.classList.toggle('is-visible', mostrar);
    barraCompra.inert = !mostrar;
  }

  function alHacerScroll() {
    const y = scrollY;
    header.classList.toggle('is-scrolled', y > 30);
    const total = document.documentElement.scrollHeight - innerHeight;
    progresoScroll.style.transform = `scaleX(${total > 0 ? y / total : 0})`;
    let activa = null;
    for (const sec of seccionesNav) if (sec.getBoundingClientRect().top <= innerHeight * 0.4) activa = sec;
    enlacesNav.forEach((a) => {
      const on = !!activa && a.getAttribute('href') === `#${activa.id}`;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
    actualizarBarraCompra();
  }
  addEventListener('scroll', alHacerScroll, { passive: true });

  document.addEventListener('zhora:cart-change', (e) => {
    enCarrito = e.detail.count;
    $('#barra-compra-cant').textContent = `${enCarrito} ${enCarrito === 1 ? 'producto' : 'productos'}`;
    $('#barra-compra-total').textContent = e.detail.texto;
    actualizarBarraCompra();
  });
  new MutationObserver(actualizarBarraCompra).observe(raiz, { attributes: true, attributeFilter: ['class'] });
  barraCompra.addEventListener('click', () => {
    setTimeout(() => {
      const form = $('#checkout-form');
      if (form && !form.closest('[hidden]')) form.scrollIntoView({ behavior: reducir ? 'auto' : 'smooth', block: 'start' });
    }, 500);
  });
  function cerrarMenu() {
    nav.classList.remove('is-open');
    raiz.classList.remove('menu-abierto');
    btnMenu.setAttribute('aria-expanded', 'false');
  }
  btnMenu.addEventListener('click', () => {
    const abierto = nav.classList.toggle('is-open');
    raiz.classList.toggle('menu-abierto', abierto);
    btnMenu.setAttribute('aria-expanded', String(abierto));
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('is-open')) { cerrarMenu(); btnMenu.focus(); } });
  matchMedia('(max-width: 820px)').addEventListener('change', cerrarMenu);

  const dots = $('#dots');
  dots.innerHTML = sabores.map((s, i) =>
    `<li><button type="button" data-sabor="${i}" style="--c:${s.color}" aria-label="Ver sabor ${escapar(s.nombre)}"></button></li>`).join('');

  let saborActual = -1;
  function pintarSabor(i, animar = true) {
    if (i === saborActual) return;
    saborActual = i;
    const s = sabores[i];
    raiz.style.setProperty('--bg', s.color);
    raiz.style.setProperty('--bg-osc', s.oscuro);
    raiz.style.setProperty('--acento', s.acento);
    $('meta[name="theme-color"]').setAttribute('content', s.oscuro);
    if (escena) escena.colorear(s.color);
    $$('button', dots).forEach((b, j) => b.setAttribute('aria-current', j === i ? 'true' : 'false'));
    const cambiar = () => {
      $('#sabor-jp').textContent = s.japones;
      $('#sabor-nombre').textContent = s.nombre;
      $('#sabor-lema').textContent = s.lema;
    };
    $('#hero-comprar').setAttribute('href', `#p-${s.id}`);
    if (!animar || reducir) return cambiar();
    gsap.timeline()
      .to('.pedestal > *', { yPercent: -60, opacity: 0, duration: 0.22, stagger: 0.04, ease: 'power2.in' })
      .add(cambiar)
      .fromTo('.pedestal > *', { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.45, stagger: 0.05, ease: 'power3.out' });
  }

  const sincronizar = () => pintarSabor(escena ? escena.saborFrente() : saborSinEscena);
  let saborSinEscena = 0;
  let ultimoToque = 0;
  const mover = (pasos, conSonido = true) => {
    if (conSonido) {
      ultimoToque = performance.now();
      sonido?.sonar('cambio');
    }
    if (escena) escena.mover(pasos);
    else saborSinEscena = (saborSinEscena + pasos + sabores.length) % sabores.length;
    sincronizar();
  };
  $('#prev').addEventListener('click', () => mover(-1));
  $('#next').addEventListener('click', () => mover(1));
  dots.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    ultimoToque = performance.now();
    sonido?.sonar('cambio');
    const i = Number(b.dataset.sabor);
    if (escena) escena.irASabor(i); else saborSinEscena = i;
    sincronizar();
  });
  if (escena) escena.alClicLata((indice) => { ultimoToque = performance.now(); sonido?.sonar('cambio'); escena.irALata(indice); sincronizar(); });

  addEventListener('keydown', (e) => {
    if (scrollY > innerHeight * 0.6 || e.target.closest('input,textarea,dialog,[role=dialog]')) return;
    if (e.key === 'ArrowRight') mover(1);
    if (e.key === 'ArrowLeft') mover(-1);
  });
  if (!reducir) setInterval(() => {
    if (document.hidden || scrollY > innerHeight * 0.5 || performance.now() - ultimoToque < 8000) return;
    if ($('#inicio:hover')) return;
    mover(1, false);
  }, 5000);
  pintarSabor(0, false);

  $('#sabores-lista').innerHTML = sabores.map((s, i) => `
    <li class="sabor revela" style="--c:${s.color};--o:${s.oscuro};--a:${s.acento}">
      <div class="sabor__lata">${lataCSS(s, 'lata--gira')}</div>
      <p class="sabor__jp" aria-hidden="true">${escapar(s.japones)}</p>
      <h3 class="sabor__nombre">${escapar(s.nombre)}</h3>
      <p class="sabor__personaje">${escapar(s.personaje)}</p>
      <p class="sabor__desc">${escapar(s.descripcion)}</p>
      <div class="sabor__acciones">
        <button type="button" class="btn btn--mini btn--linea" data-ver3d="${i}">Ver en 3D</button>
        <a class="btn btn--mini btn--crema" href="#p-${s.id}">Comprar</a>
      </div>
    </li>`).join('');
  $('#sabores-lista').addEventListener('click', (e) => {
    const b = e.target.closest('[data-ver3d]');
    if (!b) return;
    const i = Number(b.dataset.ver3d);
    ultimoToque = performance.now();
    sonido?.sonar('cambio');
    if (escena) escena.irASabor(i); else saborSinEscena = i;
    sincronizar();
    irA('#inicio');
  });

  $('#filtros').insertAdjacentHTML('beforeend', sabores.map((s) =>
    `<button type="button" class="chip" data-filtro="${s.id}" aria-pressed="false" style="--c:${s.color}">${escapar(s.nombre)}</button>`).join(''));

  const base = presentaciones[0];
  $('#productos').innerHTML = sabores.map((s) => `
    <li class="producto revela" id="p-${s.id}" data-sabor="${s.id}" style="--c:${s.color};--o:${s.oscuro}">
      <div class="producto__vista">${lataCSS(s)}<span class="producto__jp" aria-hidden="true">${escapar(s.japones)}</span></div>
      <div class="producto__info">
        <h3 class="producto__nombre">ZHORA ${escapar(s.nombre)}</h3>
        <p class="producto__lema">${escapar(s.lema)}</p>
        <fieldset class="presentaciones">
          <legend class="sr-only">Presentación de ${escapar(s.nombre)}</legend>
          ${presentaciones.map((p, j) => {
            const ahorro = base.precio * p.unidades - p.precio;
            return `<label class="pres">
              <input type="radio" name="pres-${s.id}" value="${p.id}" ${j === 0 ? 'checked' : ''}>
              <span class="pres__nombre">${escapar(p.nombre)}</span>
              <span class="pres__precio">${dinero.format(p.precio)}</span>
              <span class="pres__unidad">${p.unidades > 1 ? `${dineroExacto.format(p.precio / p.unidades)} por lata` : 'Precio por lata'}${ahorro > 0 ? ` · ahorras ${dinero.format(ahorro)}` : ''}</span>
              ${p.etiqueta ? `<span class="pres__badge">${escapar(p.etiqueta)}</span>` : ''}
            </label>`;
          }).join('')}
        </fieldset>
        <div class="producto__compra">
          <div class="qty qty--grande" role="group" aria-label="Cantidad">
            <button type="button" class="qty__btn" data-paso="-1" aria-label="Quitar uno">−</button>
            <input class="qty__val" type="number" min="1" max="50" value="1" inputmode="numeric" data-qty-for="add-${s.id}" aria-label="Cantidad de ${escapar(s.nombre)}">
            <button type="button" class="qty__btn" data-paso="1" aria-label="Agregar uno">+</button>
          </div>
          <button type="button" class="btn btn--crema producto__add" id="add-${s.id}" data-add-to-cart data-sabor="${s.id}" data-presentacion="${base.id}">
            Agregar · <span class="producto__total">${dinero.format(base.precio)}</span>
          </button>
        </div>
      </div>
    </li>`).join('');

  const actualizarProducto = (card) => {
    const pres = presentaciones.find((p) => p.id === $('input[type=radio]:checked', card).value);
    const input = $('.qty__val', card);
    let n = Math.round(Number(input.value) || 1);
    n = Math.min(50, Math.max(1, n));
    input.value = n;
    const btn = $('.producto__add', card);
    btn.dataset.presentacion = pres.id;
    $('.producto__total', card).textContent = dinero.format(pres.precio * n);
    card.dataset.pres = pres.id;
  };
  $('#productos').addEventListener('change', (e) => {
    const card = e.target.closest('.producto');
    if (card) actualizarProducto(card);
  });
  $('#productos').addEventListener('click', (e) => {
    const b = e.target.closest('[data-paso]');
    if (!b) return;
    const card = b.closest('.producto');
    const input = $('.qty__val', card);
    input.value = Number(input.value) + Number(b.dataset.paso);
    actualizarProducto(card);
  });
  $('#productos').addEventListener('click', (e) => {
    const b = e.target.closest('.producto__add');
    if (!b) return;
    const card = b.closest('.producto');
    if (!reducir) gsap.fromTo($('.lata', card), { y: 0, rotate: 0 }, { y: -26, rotate: -8, duration: 0.25, yoyo: true, repeat: 1, ease: 'power2.out' });
    setTimeout(() => { $('.qty__val', card).value = 1; actualizarProducto(card); }, 0);
  });

  $('#filtros').addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b) return;
    const f = b.dataset.filtro;
    $$('.chip', $('#filtros')).forEach((c) => {
      const on = c === b;
      c.classList.toggle('is-on', on);
      c.setAttribute('aria-pressed', String(on));
    });
    $$('.producto').forEach((card) => {
      const ver = f === 'todos' || card.dataset.sabor === f;
      card.hidden = !ver;
    });
    ST.refresh();
  });

  $('#btn-wa').href = `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent('¡Hola ZHORA! Tengo una pregunta 🙂')}`;

  $('#boletin').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = $('#boletin-correo');
    const msg = $('#boletin-msg');
    const correo = input.value.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)) {
      msg.textContent = 'Escribe un correo válido, por ejemplo tu@correo.com';
      msg.className = 'boletin__msg is-error';
      input.setAttribute('aria-invalid', 'true');
      input.focus();
      return;
    }
    let lista = [];
    try { lista = JSON.parse(localStorage.getItem(CONFIG.claveBoletin)) || []; } catch { lista = []; }
    const ya = lista.includes(correo);
    if (!ya) lista.push(correo);
    try {
      localStorage.setItem(CONFIG.claveBoletin, JSON.stringify(lista));
    } catch {
      msg.className = 'boletin__msg is-error';
      msg.textContent = 'No pudimos guardar tu correo en este navegador. Intenta de nuevo.';
      return;
    }
    input.removeAttribute('aria-invalid');
    msg.className = 'boletin__msg is-ok';
    msg.textContent = ya ? 'Ya estabas en el club. ¡Gracias! 💖' : '¡Listo! Ya eres parte del club ZHORA. Usa ZHORA10 en tu primera compra.';
    input.value = '';
  });

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-modal-open]');
    if (b) $(`#modal-${b.dataset.modalOpen}`).showModal();
  });
  $$('dialog.modal').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));

  const canvas = $('#escena');
  const pasos = $$('.paso');
  const marcas = $$('.historia__barra li');
  const contados = new Set();

  function contar(el) {
    if (contados.has(el)) return;
    contados.add(el);
    const meta = Number(el.dataset.to);
    if (reducir || meta === 0) { el.textContent = meta; return; }
    const o = { v: 0 };
    gsap.to(o, { v: meta, duration: 1.2, ease: 'power2.out', onUpdate: () => { el.textContent = Math.round(o.v); } });
  }
  function pasoActivo(i) {
    pasos.forEach((p, j) => p.classList.toggle('is-on', j === i));
    marcas.forEach((m, j) => m.classList.toggle('is-on', j <= i));
    const c = $('.contar', pasos[i]);
    if (c) contar(c);
  }

  const vis = { salida: 0, desfile: 0, enDesfile: false };
  const aplicarCanvas = () => {
    let op;
    if (vis.enDesfile) {
      const d = vis.desfile;
      op = Math.min(1, d / 0.18, (1 - d) / 0.18);
    } else op = 1 - vis.salida;
    op = Math.max(0, Math.min(1, op));
    canvas.style.opacity = op;
    if (escena) {
      escena.estado.visible = op > 0.01;
      escena.estado.enDesfile = vis.enDesfile;
      escena.estado.desfile = vis.desfile;
    }
  };

  ST.create({
    trigger: '#energia', start: 'top bottom', end: 'top top', scrub: true,
    onUpdate: (st) => { if (escena) escena.estado.historia = st.progress; raiz.style.setProperty('--hero-sale', st.progress); }
  });
  ST.create({
    trigger: '.historia__pin', start: 'top top', end: () => `+=${innerHeight * (esMovil ? 1.8 : 2.4)}`, pin: true, scrub: true,
    onUpdate: (st) => {
      if (escena) escena.estado.giroHistoria = st.progress * Math.PI * 3;
      pasoActivo(Math.min(2, Math.floor(st.progress * 3)));
    }
  });
  pasoActivo(0);
  ST.create({
    trigger: '#sabores', start: 'top 70%', end: 'top 20%', scrub: true,
    onUpdate: (st) => { vis.salida = st.progress; aplicarCanvas(); }
  });
  ST.create({
    trigger: '.desfile', start: 'top bottom', end: 'bottom top', scrub: true,
    onUpdate: (st) => { vis.desfile = st.progress; aplicarCanvas(); },
    onToggle: (st) => { vis.enDesfile = st.isActive; aplicarCanvas(); }
  });

  if (!reducir) {
    ST.batch('.revela, .titulo, .eyebrow, .faq details, .beneficios li', {
      start: 'top 88%',
      onEnter: (els) => gsap.fromTo(els, { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8, stagger: 0.08, ease: 'power3.out', overwrite: true })
    });
    gsap.to('.desfile__txt', { xPercent: -25, ease: 'none', scrollTrigger: { trigger: '.desfile', scrub: true } });
  }

  document.fonts?.ready.then(() => ST.refresh());

  return {
    entrada() {
      sincronizar();
      alHacerScroll();
      if (!escena) return;
      escena.latas.forEach((l, i) => {
        if (reducir) { l.userData.entrada = 0; return; }
        gsap.to(l.userData, { entrada: 0, duration: 1.6, delay: 0.15 + i * 0.07, ease: 'power3.out' });
      });
      if (!reducir) gsap.from('.hero__big, .hero__kana, .hero__ui, .hero__cta, .dots', { y: 60, opacity: 0, duration: 1.1, stagger: 0.08, ease: 'power3.out', delay: 0.2 });
    }
  };
}
