import { CONFIG } from './config.js';

const FORMATO_DINERO = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN'
});
const MAX_CANTIDAD = 50;
const CLAVE_ULTIMO_PEDIDO = 'zhora-ultimo-pedido';

export function initCart(datos) {
  const $ = (selector, root = document) => (root || document).querySelector(selector);
  const $$ = (selector, root = document) => [...(root || document).querySelectorAll(selector)];
  const panel = $('#cart-drawer');
  const overlay = $('#cart-overlay');
  const lista = $('#cart-items');
  const contador = $('#cart-count');
  const live = $('#cart-live');
  const toast = $('#toast');
  const checkout = $('#checkout-form');
  const lineas = new Map();
  const sabores = new Map((datos?.sabores || []).map((item) => [String(item.id), item]));
  const presentaciones = new Map((datos?.presentaciones || []).map((item) => [String(item.id), item]));
  let cupon = '';
  let descuento = 0;
  let tasaCupon = 0;
  let focoAnterior = null;
  let temporizadorToast;
  let temporizadorCierre;
  let totalActual = 0;

  const dinero = (valor) => FORMATO_DINERO.format(Number(valor) || 0);
  const limitar = (valor) => Math.min(MAX_CANTIDAD, Math.max(1, Math.floor(Number(valor) || 1)));
  const claveLinea = (sabor, presentacion) => `${sabor}:${presentacion}`;
  const cantidadTotal = () => [...lineas.values()].reduce((total, item) => total + item.cantidad, 0);
  const subtotalBruto = () => [...lineas.values()].reduce((total, item) => {
    return total + presentaciones.get(item.presentacion).precio * item.cantidad;
  }, 0);
  const subtotalFinal = () => Math.max(0, subtotalBruto() - descuento);

  function guardar() {
    try {
      localStorage.setItem(CONFIG.claveCarrito, JSON.stringify([...lineas.values()]));
    } catch (_) {
    }
  }

  function cargar() {
    try {
      const guardado = JSON.parse(localStorage.getItem(CONFIG.claveCarrito) || '[]');
      if (!Array.isArray(guardado)) return;
      for (const fila of guardado) {
        const sabor = String(fila?.sabor ?? '');
        const presentacion = String(fila?.presentacion ?? '');
        if (!sabores.has(sabor) || !presentaciones.has(presentacion)) continue;
        const key = claveLinea(sabor, presentacion);
        const cantidad = limitar(fila.cantidad);
        const previa = lineas.get(key)?.cantidad || 0;
        lineas.set(key, { sabor, presentacion, cantidad: Math.min(MAX_CANTIDAD, previa + cantidad) });
      }
    } catch (_) {
      lineas.clear();
    }
  }

  function anunciar(texto) {
    if (live) live.textContent = texto;
  }

  function mostrarToast(texto) {
    if (!toast) return;
    toast.textContent = texto;
    toast.classList.add('is-visible');
    clearTimeout(temporizadorToast);
    temporizadorToast = setTimeout(() => toast.classList.remove('is-visible'), 2500);
  }

  function emitirCambio() {
    const count = cantidadTotal();
    document.dispatchEvent(new CustomEvent('zhora:cart-change', { detail: { count, total: totalActual, texto: dinero(totalActual) } }));
  }

  function actualizarContador() {
    if (!contador) return;
    const count = cantidadTotal();
    contador.textContent = String(count);
    contador.hidden = count === 0;
    contador.setAttribute('aria-label', `${count} ${count === 1 ? 'producto' : 'productos'} en el carrito`);
  }

  function actualizarTotales() {
    const subtotal = subtotalBruto();
    descuento = subtotal * tasaCupon;
    const rebaja = Math.min(descuento, subtotal);
    descuento = rebaja;
    const despuesDescuento = Math.max(0, subtotal - rebaja);
    const entrega = $('input[name="entrega"]:checked', checkout)?.value || 'envio';
    const gratisDesde = Number(datos?.envio?.gratisDesde) || 0;
    const envio = entrega === 'recoger' || despuesDescuento >= gratisDesde
      ? 0
      : Number(datos?.envio?.costo) || 0;
    const vacio = lineas.size === 0;

    if ($('#cart-subtotal')) $('#cart-subtotal').textContent = dinero(subtotal);
    if ($('#cart-descuento')) $('#cart-descuento').textContent = `−${dinero(rebaja)}`;
    if ($('#cart-descuento-row')) $('#cart-descuento-row').hidden = !cupon || rebaja <= 0;
    if ($('#cart-envio')) $('#cart-envio').textContent = entrega === 'recoger' ? 'Recoger en tienda' : (envio ? dinero(envio) : 'Gratis');
    totalActual = despuesDescuento + envio;
    if ($('#cart-total')) $('#cart-total').textContent = dinero(totalActual);
    if ($('#cart-summary')) $('#cart-summary').hidden = vacio;

    const restantes = Math.max(0, gratisDesde - despuesDescuento);
    const hint = $('#cart-envio-hint');
    if (hint) hint.textContent = entrega === 'recoger'
      ? 'Recoger en tienda'
      : (restantes > 0 ? `Te faltan ${dinero(restantes)} para envío gratis` : '¡Tienes envío gratis!');
    const barra = $('#cart-envio-bar');
    if (barra) barra.style.setProperty('--p', String(gratisDesde > 0 ? Math.min(1, despuesDescuento / gratisDesde) : 1));
    emitirCambio();
  }

  function dibujar() {
    if (!lista) return;
    lista.replaceChildren();
    for (const [key, fila] of lineas) {
      const sabor = sabores.get(fila.sabor);
      const presentacion = presentaciones.get(fila.presentacion);
      const item = document.createElement('li');
      item.className = 'cart-item';
      item.dataset.key = key;
      item.style.setProperty('--c', sabor.color || 'transparent');

      const lata = document.createElement('div');
      lata.className = 'cart-item__can';
      lata.style.setProperty('--img', `url("${String(sabor.mini || '').replace(/["\\\n\r]/g, '')}")`);
      lata.setAttribute('aria-hidden', 'true');

      const info = document.createElement('div');
      info.className = 'cart-item__info';
      const nombre = document.createElement('p');
      nombre.className = 'cart-item__name';
      nombre.textContent = sabor.nombre;
      const meta = document.createElement('p');
      meta.className = 'cart-item__meta';
      meta.textContent = `${presentacion.nombre} · ${dinero(presentacion.precio)} c/u`;
      const qty = document.createElement('div');
      qty.className = 'qty';
      qty.setAttribute('role', 'group');
      qty.setAttribute('aria-label', `Cantidad de ${sabor.nombre}, ${presentacion.nombre}`);
      const menos = document.createElement('button');
      menos.type = 'button'; menos.className = 'qty__btn'; menos.dataset.act = 'menos';
      menos.setAttribute('aria-label', 'Quitar uno'); menos.textContent = '−';
      const valor = document.createElement('output');
      valor.className = 'qty__val'; valor.textContent = String(fila.cantidad);
      const mas = document.createElement('button');
      mas.type = 'button'; mas.className = 'qty__btn'; mas.dataset.act = 'mas';
      mas.setAttribute('aria-label', 'Agregar uno'); mas.textContent = '+';
      qty.append(menos, valor, mas);
      info.append(nombre, meta, qty);

      const derecha = document.createElement('div');
      derecha.className = 'cart-item__right';
      const precio = document.createElement('p');
      precio.className = 'cart-item__price';
      precio.textContent = dinero(presentacion.precio * fila.cantidad);
      const borrar = document.createElement('button');
      borrar.type = 'button'; borrar.className = 'cart-item__del'; borrar.dataset.act = 'borrar';
      borrar.setAttribute('aria-label', `Eliminar ${sabor.nombre}, ${presentacion.nombre}`);
      borrar.textContent = 'Eliminar';
      derecha.append(precio, borrar);
      item.append(lata, info, derecha);
      lista.append(item);
    }
    const vacio = lineas.size === 0;
    if ($('#cart-empty')) $('#cart-empty').hidden = !vacio;
    actualizarContador();
    actualizarTotales();
  }

  function cambiar(sabor, presentacion, cantidad, notificar = true) {
    sabor = String(sabor ?? '');
    presentacion = String(presentacion ?? '');
    if (!sabores.has(sabor) || !presentaciones.has(presentacion)) return false;
    const key = claveLinea(sabor, presentacion);
    if (cantidad <= 0) lineas.delete(key);
    else lineas.set(key, { sabor, presentacion, cantidad: limitar(cantidad) });
    guardar();
    dibujar();
    if (notificar) emitirCambio();
    return true;
  }

  function add(sabor, presentacion, cantidad = 1) {
    sabor = String(sabor ?? '');
    presentacion = String(presentacion ?? '');
    if (!sabores.has(sabor) || !presentaciones.has(presentacion)) return false;
    const previo = lineas.get(claveLinea(sabor, presentacion))?.cantidad || 0;
    if ($('#checkout-ok')) $('#checkout-ok').hidden = true;
    cambiar(sabor, presentacion, Math.min(MAX_CANTIDAD, previo + limitar(cantidad)), false);
    const texto = `${sabores.get(sabor).nombre} · ${presentaciones.get(presentacion).nombre} agregado al carrito`;
    mostrarToast(texto);
    anunciar(texto);
    if (contador) {
      contador.classList.remove('bump');
      requestAnimationFrame(() => contador.classList.add('bump'));
      setTimeout(() => contador.classList.remove('bump'), 400);
    }
    emitirCambio();
    return true;
  }

  function open() {
    if (!panel || !overlay) return;
    clearTimeout(temporizadorCierre);
    focoAnterior = document.activeElement;
    panel.hidden = false;
    overlay.hidden = false;
    for (const boton of $$('[data-cart-open]')) boton.setAttribute('aria-expanded', 'true');
    document.documentElement.classList.add('cart-abierto');
    document.dispatchEvent(new CustomEvent('zhora:cart-open'));
    requestAnimationFrame(() => {
      panel.classList.add('is-open');
      overlay.classList.add('is-open');
      $('[data-cart-close]', panel)?.focus();
    });
  }

  function close() {
    if (!panel || panel.hidden) return;
    panel.classList.remove('is-open');
    overlay?.classList.remove('is-open');
    for (const boton of $$('[data-cart-open]')) boton.setAttribute('aria-expanded', 'false');
    document.documentElement.classList.remove('cart-abierto');
    clearTimeout(temporizadorCierre);
    temporizadorCierre = setTimeout(() => {
      panel.hidden = true;
      if (overlay) overlay.hidden = true;
      if (focoAnterior?.isConnected) focoAnterior.focus();
    }, 400);
  }

  for (const boton of $$('[data-cart-open]')) {
    boton.setAttribute('aria-expanded', 'false');
    boton.addEventListener('click', open);
  }
  for (const boton of $$('[data-cart-close]')) boton.addEventListener('click', close);
  overlay?.addEventListener('click', close);

  document.addEventListener('keydown', (event) => {
    if (!panel || panel.hidden) return;
    if (event.key === 'Escape') { event.preventDefault(); close(); return; }
    if (event.key !== 'Tab') return;
    const controles = $$('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', panel)
      .filter((element) => !element.hidden && element.getClientRects().length);
    if (!controles.length) { event.preventDefault(); panel.focus(); return; }
    const primero = controles[0], ultimo = controles[controles.length - 1];
    if (event.shiftKey && (document.activeElement === primero || !panel.contains(document.activeElement))) {
      event.preventDefault(); ultimo.focus();
    } else if (!event.shiftKey && (document.activeElement === ultimo || !panel.contains(document.activeElement))) {
      event.preventDefault(); primero.focus();
    }
  });

  lista?.addEventListener('click', (event) => {
    const boton = event.target.closest('button[data-act]');
    const item = boton?.closest('.cart-item');
    if (!boton || !item || !lineas.has(item.dataset.key)) return;
    const fila = lineas.get(item.dataset.key);
    if (boton.dataset.act === 'borrar') cambiar(fila.sabor, fila.presentacion, 0);
    if (boton.dataset.act === 'mas') cambiar(fila.sabor, fila.presentacion, fila.cantidad + 1);
    if (boton.dataset.act === 'menos') cambiar(fila.sabor, fila.presentacion, fila.cantidad - 1);
  });

  document.addEventListener('click', (event) => {
    const boton = event.target.closest('[data-add-to-cart]');
    if (!boton) return;
    const qtyInput = boton.id ? $(`[data-qty-for="${CSS.escape(boton.id)}"]`) : null;
    add(boton.dataset.sabor, boton.dataset.presentacion, qtyInput?.value || 1);
  });

  $('#cupon-form')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const input = $('input[name="cupon"]', event.currentTarget);
    const mensaje = $('#cupon-msg');
    const codigo = String(input?.value || '').trim().toUpperCase();
    const codigos = datos?.cupones || {};
    const encontrado = Object.keys(codigos).find((clave) => clave.toUpperCase() === codigo);
    if (!encontrado) {
      cupon = ''; descuento = 0; tasaCupon = 0;
      if (mensaje) { mensaje.textContent = 'Ese cupón no existe. Revisa el código e inténtalo de nuevo.'; mensaje.setAttribute('role', 'alert'); }
    } else {
      cupon = encontrado;
      tasaCupon = Math.min(1, Math.max(0, Number(codigos[encontrado]) || 0));
      descuento = subtotalBruto() * tasaCupon;
      if (mensaje) { mensaje.textContent = `Cupón ${encontrado} aplicado.`; mensaje.removeAttribute('role'); }
    }
    dibujar();
  });

  $$('input[name="entrega"]', checkout).forEach((radio) => radio.addEventListener('change', () => {
    const recoger = $('input[name="entrega"]:checked', checkout)?.value === 'recoger';
    const campo = $('#campo-direccion');
    if (campo) campo.hidden = recoger;
    actualizarTotales();
  }));

  function leerCampo(nombre) {
    return $(`[name="${nombre}"]`, checkout);
  }

  function mostrarError(nombre, texto) {
    const campo = leerCampo(nombre);
    const error = $(`[data-error-for="${nombre}"]`, checkout);
    if (error) error.textContent = texto;
    if (campo) {
      if (texto) campo.setAttribute('aria-invalid', 'true');
      else campo.removeAttribute('aria-invalid');
    }
  }

  function crearNumeroPedido() {
    const fecha = new Date();
    const fechaId = `${fecha.getFullYear()}${String(fecha.getMonth() + 1).padStart(2, '0')}${String(fecha.getDate()).padStart(2, '0')}`;
    const aleatorio = Math.floor(Math.random() * 0x10000).toString(16).toUpperCase().padStart(4, '0');
    return `ZH-${fechaId}-${aleatorio}`;
  }

  checkout?.addEventListener('submit', (event) => {
    event.preventDefault();
    const nombre = String(leerCampo('nombre')?.value || '').trim();
    const telefono = String(leerCampo('telefono')?.value || '').trim();
    const telefonoLimpio = telefono.replace(/[\s-]/g, '');
    const entrega = $('input[name="entrega"]:checked', checkout)?.value || 'envio';
    const direccion = String(leerCampo('direccion')?.value || '').trim();
    const errores = {
      nombre: nombre.length < 3 ? 'Escribe tu nombre (mínimo 3 caracteres).' : '',
      telefono: !/^\d{10}$/.test(telefonoLimpio) ? 'Escribe un teléfono de 10 dígitos.' : '',
      direccion: entrega === 'envio' && direccion.length < 10 ? 'Escribe una dirección de al menos 10 caracteres.' : ''
    };
    for (const [campo, texto] of Object.entries(errores)) mostrarError(campo, texto);
    const primero = Object.keys(errores).find((campo) => errores[campo]);
    if (primero) { leerCampo(primero)?.focus(); return; }
    if (!lineas.size) {
      anunciar('Agrega al menos un producto al carrito antes de continuar.');
      return;
    }

    const subtotal = subtotalBruto();
    const rebaja = Math.min(descuento, subtotal);
    const base = subtotal - rebaja;
    const envio = entrega === 'recoger' || base >= (Number(datos?.envio?.gratisDesde) || 0)
      ? 0 : Number(datos?.envio?.costo) || 0;
    const total = base + envio;
    const notas = String(leerCampo('notas')?.value || '').trim();
    const filasTexto = [...lineas.values()].map((fila) => {
      const sabor = sabores.get(fila.sabor), presentacion = presentaciones.get(fila.presentacion);
      return `• ${fila.cantidad} × ${sabor.nombre} – ${presentacion.nombre} = ${dinero(presentacion.precio * fila.cantidad)}`;
    });
    const pedido = crearNumeroPedido();
    const mensaje = [
      '¡Hola ZHORA! 👋 Quiero hacer este pedido:', '',
      ...filasTexto, '',
      `Subtotal: ${dinero(subtotal)}`,
      ...(cupon && rebaja > 0 ? [`Descuento (${cupon}): -${dinero(rebaja)}`] : []),
      `Envío: ${entrega === 'recoger' ? 'Recoger en tienda' : (envio ? dinero(envio) : 'Gratis')}`,
      `Total: ${dinero(total)}`, '',
      `Nombre: ${nombre}`,
      `Teléfono: ${telefonoLimpio}`,
      `Entrega: ${entrega === 'recoger' ? 'Recoger en tienda' : 'Envío a domicilio'}`,
      ...(entrega === 'envio' ? [`Dirección: ${direccion}`] : []),
      ...(notas ? [`Notas: ${notas}`] : []),
      `Pedido #${pedido}`
    ].join('\n');
    const url = `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(mensaje)}`;
    window.open(url, '_blank', 'noopener');
    try { localStorage.setItem(CLAVE_ULTIMO_PEDIDO, JSON.stringify({ numero: pedido, mensaje, fecha: new Date().toISOString() })); } catch (_) { }
    const ok = $('#checkout-ok');
    if (ok) {
      ok.replaceChildren();
      const titulo = document.createElement('p');
      titulo.className = 'cart__ok-titulo';
      titulo.textContent = `¡Listo! Tu pedido ${pedido} ya está escrito en WhatsApp.`;
      const ayuda = document.createElement('p');
      ayuda.textContent = 'Solo dale enviar en el chat y te confirmamos. Si no se abrió WhatsApp, usa este botón:';
      const enlace = document.createElement('a');
      enlace.className = 'btn btn--wa';
      enlace.href = url; enlace.target = '_blank'; enlace.rel = 'noopener';
      enlace.textContent = 'Abrir WhatsApp';
      ok.append(titulo, ayuda, enlace);
      ok.hidden = false;
      ok.focus();
      document.dispatchEvent(new CustomEvent('zhora:pedido', { detail: { numero: pedido } }));
    }
    lineas.clear(); cupon = ''; descuento = 0; tasaCupon = 0; guardar(); dibujar();
    if ($('#cart-empty')) $('#cart-empty').hidden = true;
    checkout.reset();
    const campoDireccion = $('#campo-direccion');
    if (campoDireccion) campoDireccion.hidden = false;
    if ($('#cupon-msg')) $('#cupon-msg').textContent = '';
    emitirCambio();
  });

  cargar();
  guardar();
  dibujar();

  window.ZhoraCart = { add, open, close, count: cantidadTotal, total: () => totalActual, totalTexto: () => dinero(totalActual) };
  emitirCambio();
}
