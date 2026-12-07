import * as THREE from 'three';
import { RoomEnvironment } from './RoomEnvironment.js';

const TOTAL_LATAS = 8;
const PASO = (Math.PI * 2) / TOTAL_LATAS;
const R_LATA = 0.5;
const ALTO_ETIQUETA = 1.62;

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (t) => Math.min(1, Math.max(0, t));
const suave = (t) => t * t * (3 - 2 * t);
const envolver = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function crearGeometrias(lados) {
  const h = ALTO_ETIQUETA / 2;
  const cuerpo = new THREE.CylinderGeometry(R_LATA, R_LATA, ALTO_ETIQUETA, lados, 1, true);

  const arriba = [
    [R_LATA, h], [0.495, h + 0.03], [0.47, h + 0.08], [0.44, h + 0.115],
    [0.445, h + 0.13], [0.45, h + 0.145], [0.44, h + 0.155], [0.425, h + 0.15],
    [0.42, h + 0.125], [0.30, h + 0.12], [0.0, h + 0.118]
  ].map(([x, y]) => new THREE.Vector2(x, y)).reverse();
  const tapa = new THREE.LatheGeometry(arriba, lados);

  const abajo = [
    [0.0, -h - 0.07], [0.30, -h - 0.08], [0.38, -h - 0.10], [0.40, -h - 0.115],
    [0.44, -h - 0.10], [0.48, -h - 0.05], [R_LATA, -h]
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const fondo = new THREE.LatheGeometry(abajo, lados);

  const pestana = new THREE.TorusGeometry(0.085, 0.022, 10, 32);
  pestana.scale(1, 1.4, 0.35);
  pestana.rotateX(Math.PI / 2);
  pestana.translate(0, h + 0.135, 0.12);

  const boca = new THREE.CircleGeometry(0.1, 32);
  boca.scale(1.25, 0.8, 1);
  boca.rotateX(-Math.PI / 2);
  boca.translate(0, h + 0.121, 0.24);

  const remache = new THREE.CylinderGeometry(0.03, 0.03, 0.015, 16);
  remache.translate(0, h + 0.125, 0.02);

  return { cuerpo, tapa, fondo, pestana, boca, remache };
}

function crearLata(geo, materialEtiqueta, metal, bocaMat) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(geo.cuerpo, materialEtiqueta));
  g.add(new THREE.Mesh(geo.tapa, metal));
  g.add(new THREE.Mesh(geo.fondo, metal));
  g.add(new THREE.Mesh(geo.pestana, metal));
  g.add(new THREE.Mesh(geo.remache, metal));
  g.add(new THREE.Mesh(geo.boca, bocaMat));
  return g;
}

function texturaBrillo() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const gr = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function crearEscena(canvas, sabores, alProgreso = () => {}) {
  const reducir = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ligero = matchMedia('(max-width: 820px), (pointer: coarse)').matches;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: ligero ? 'default' : 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, ligero ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;

  const escena = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  escena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camara = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camara.position.set(0, 0.35, 10);

  const luzPrincipal = new THREE.DirectionalLight(0xffffff, 1.6);
  luzPrincipal.position.set(3, 4, 6);
  const contraluz = new THREE.DirectionalLight(0xff6fae, 3);
  contraluz.position.set(-4, 2, -3);
  escena.add(luzPrincipal, contraluz, new THREE.AmbientLight(0xffffff, 0.35));

  const gestor = new THREE.LoadingManager();
  gestor.onProgress = (_url, cargadas, total) => alProgreso(cargadas / total);
  const listo = new Promise((ok) => { gestor.onLoad = ok; gestor.onError = (url) => console.warn('No cargó', url); });
  const cargador = new THREE.TextureLoader(gestor);
  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), ligero ? 4 : 16);

  const materiales = sabores.map((s) => {
    const tex = cargador.load(s.textura);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.anisotropy = maxAniso;
    tex.offset.x = 0.43;
    if (ligero) return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.3, metalness: 0.28 });
    return new THREE.MeshPhysicalMaterial({
      map: tex, roughness: 0.32, metalness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.18
    });
  });
  const metal = new THREE.MeshStandardMaterial({ color: 0xdfe3e8, metalness: 1, roughness: 0.22, side: THREE.DoubleSide });

  const bocaMat = new THREE.MeshStandardMaterial({ color: 0x8d939a, metalness: 1, roughness: 0.4 });
  const geo = crearGeometrias(ligero ? 48 : 96);
  const latas = [];
  for (let i = 0; i < TOTAL_LATAS; i++) {
    const sabor = i % sabores.length;
    const lata = crearLata(geo, materiales[sabor], metal, bocaMat);
    lata.userData = {
      indice: i, sabor,
      inclinacion: Math.sin(i * 1.7) * 0.28,
      fase: i * 0.9,
      entrada: 1,
      giroExtra: 0
    };
    escena.add(lata);
    latas.push(lata);
  }

  const brillo = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 3.2),
    new THREE.MeshBasicMaterial({ map: texturaBrillo(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xff6fae, opacity: 0.9 })
  );
  brillo.rotation.x = -Math.PI / 2;
  escena.add(brillo);

  const estado = {
    anillo: 0, anilloMeta: 0,
    historia: 0,
    giroHistoria: 0,
    desfile: 0,
    enDesfile: false,
    raton: new THREE.Vector2(), ratonSuave: new THREE.Vector2(),
    arrastre: 0, arrastreVel: 0,
    visible: true,
    perdido: false,
    colorContraluz: new THREE.Color(0xff6fae)
  };

  let ancho = 0, alto = 0, movil = false, ajusteY = 0;
  function redimensionar() {
    const w = canvas.clientWidth || innerWidth;
    const hh = canvas.clientHeight || innerHeight;
    if (w === ancho && Math.abs(hh - alto) < 2) return;
    ancho = w;
    alto = hh;
    movil = ancho / alto < 0.8;
    renderer.setSize(ancho, alto, false);
    camara.aspect = ancho / alto;
    camara.fov = movil ? 42 : 30;
    ajusteY = movil ? 0.9 : 0.75;
    camara.updateProjectionMatrix();
  }
  redimensionar();
  addEventListener('resize', redimensionar);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); estado.perdido = true; });
  canvas.addEventListener('webglcontextrestored', () => { estado.perdido = false; ancho = 0; redimensionar(); });

  const rayo = new THREE.Raycaster();
  let alClicLata = () => {};
  let presionado = null;

  addEventListener('pointermove', (e) => {
    if (!e.isPrimary) return;
    if (e.pointerType === 'mouse') estado.raton.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    if (presionado && estado.historia < 0.5) {
      const dx = e.clientX - presionado.x;
      const dy = e.clientY - presionado.y;
      presionado.x = e.clientX;
      presionado.y = e.clientY;
      presionado.movio += Math.abs(dx) + Math.abs(dy);
      if (Math.abs(dx) > Math.abs(dy)) estado.arrastreVel = dx * 0.012;
    }
  }, { passive: true });
  addEventListener('pointercancel', () => { presionado = null; });

  const zonaHero = document.getElementById('inicio');
  zonaHero.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.target.closest('a,button')) return;
    presionado = { x: e.clientX, y: e.clientY, movio: 0 };
  });
  addEventListener('pointerup', (e) => {
    if (!presionado) return;
    const fueClic = presionado.movio < 6;
    presionado = null;
    if (!fueClic || estado.historia > 0.1) return;
    const p = new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    rayo.setFromCamera(p, camara);
    const hit = rayo.intersectObjects(latas, true)[0];
    if (hit) {
      let o = hit.object; while (o.parent && o.parent !== escena) o = o.parent;
      alClicLata(o.userData.indice);
    }
  });

  const tmpA = { p: new THREE.Vector3(), r: new THREE.Euler(), s: 1 };
  const tmpB = { p: new THREE.Vector3(), r: new THREE.Euler(), s: 1 };

  function poseCarrusel(lata, t, out) {
    const d = lata.userData;
    const R = movil ? 2.1 : 4.4;
    const a = envolver((d.indice - estado.anillo) * PASO);
    const cerca = clamp01(1 - Math.abs(a) / PASO);
    const flotar = reducir ? 0 : Math.sin(t * 1.1 + d.fase) * 0.08;
    out.p.set(Math.sin(a) * R, -0.25 + flotar + (1 - cerca) * 0.15, (Math.cos(a) - 1) * R * 0.85);
    out.r.set(
      0.08 + (1 - cerca) * 0.1,
      -a * 0.55 + d.giroExtra + (reducir ? 0 : Math.sin(t * 0.5 + d.fase) * 0.15),
      lerp(d.inclinacion, 0.1, cerca)
    );
    out.s = (movil ? 0.78 : 0.85) + cerca * (movil ? 0.38 : 0.45);
    return cerca;
  }

  function poseHistoria(lata, t, cerca, out) {
    const d = lata.userData;
    if (cerca > 0.5) {
      out.p.set(movil ? 0 : 1.6, (movil ? 0.75 : -0.05) - ajusteY, 1.2);
      out.r.set(0.12, estado.giroHistoria + d.giroExtra, 0.22 * Math.sin(estado.giroHistoria * 0.5));
      out.s = movil ? 1.1 : 1.55;
    } else {
      const a = envolver((d.indice - estado.anillo) * PASO);
      out.p.set(Math.sin(a) * 10 + Math.sign(a || 1) * 3, -7, -4);
      out.r.set(1, a * 2, 1.2);
      out.s = 0.02;
    }
  }

  function poseDesfile(lata, t, out) {
    const d = lata.userData;
    const u = d.indice / (TOTAL_LATAS - 1) - 0.5;
    if (movil) {
      const subir = (estado.desfile - 0.5) * 11;
      out.p.set(u * 2.6 + Math.sin(t * 0.8 + d.fase) * 0.08, -u * 10 + subir - 1, -Math.abs(u) * 1.2);
      out.r.set(0.15, estado.desfile * 6 + d.indice * 0.5, -0.32);
      out.s = 0.78;
      return;
    }
    const corrimiento = (0.5 - estado.desfile) * (movil ? 6 : 9);
    out.p.set(u * (movil ? 7 : 12) + corrimiento, u * 2.6 - 0.2, -Math.abs(u) * 2.5);
    out.r.set(0.15, estado.desfile * 7 + d.indice * 0.5, -0.45);
    out.s = movil ? 0.8 : 1;
  }

  const reloj = new THREE.Timer();
  function dibujar() {
    requestAnimationFrame(dibujar);
    reloj.update();
    const dt = Math.min(reloj.getDelta(), 0.05);
    const t = reloj.getElapsed();
    if (!estado.visible || estado.perdido) return;

    const k = reducir ? 1 : 1 - Math.pow(0.0015, dt);
    estado.anillo = lerp(estado.anillo, estado.anilloMeta, k);
    estado.ratonSuave.lerp(estado.raton, k * 0.6);

    estado.arrastre += estado.arrastreVel;
    estado.arrastreVel *= 0.92;

    const h = suave(clamp01(estado.historia));
    let frente = null;
    for (const lata of latas) {
      const d = lata.userData;
      let cerca;
      if (estado.enDesfile) {
        poseDesfile(lata, t, tmpA);
        lata.position.copy(tmpA.p);
        lata.rotation.copy(tmpA.r);
        lata.scale.setScalar(tmpA.s);
        continue;
      }
      cerca = poseCarrusel(lata, t, tmpA);
      if (cerca > 0.5) { frente = lata; d.giroExtra = estado.arrastre; }
      poseHistoria(lata, t, cerca, tmpB);
      lata.position.lerpVectors(tmpA.p, tmpB.p, h);
      lata.rotation.set(lerp(tmpA.r.x, tmpB.r.x, h), lerp(tmpA.r.y, tmpB.r.y, h), lerp(tmpA.r.z, tmpB.r.z, h));
      lata.scale.setScalar(lerp(tmpA.s, tmpB.s, h));
      lata.position.y -= suave(d.entrada) * 7;
      lata.rotation.z += d.entrada * 0.8;
    }

    if (frente && !estado.enDesfile) {
      brillo.visible = true;
      brillo.position.set(frente.position.x, frente.position.y - 0.95 * frente.scale.x, frente.position.z);
      brillo.scale.setScalar(frente.scale.x * (1 - h * 0.3));
      brillo.material.opacity = 0.85 * (1 - frente.userData.entrada);
    } else brillo.visible = false;

    contraluz.color.lerp(estado.colorContraluz, k);
    brillo.material.color.copy(contraluz.color);

    camara.position.x = estado.ratonSuave.x * 0.35;
    camara.position.y = 0.35 + estado.ratonSuave.y * 0.2;
    camara.lookAt(0, -0.1 - ajusteY, 0);

    renderer.render(escena, camara);
  }

  return {
    latas,
    estado,
    iniciar: () => dibujar(),
    indiceFrente: () => ((Math.round(estado.anilloMeta) % TOTAL_LATAS) + TOTAL_LATAS) % TOTAL_LATAS,
    saborFrente() { return this.indiceFrente() % sabores.length; },
    mover(pasos) { estado.anilloMeta += pasos; },
    irASabor(sabor) {
      const actual = Math.round(estado.anilloMeta);
      let mejor = actual, dist = Infinity;
      for (let j = actual - TOTAL_LATAS; j <= actual + TOTAL_LATAS; j++) {
        const idx = ((j % TOTAL_LATAS) + TOTAL_LATAS) % TOTAL_LATAS;
        if (idx % sabores.length === sabor && Math.abs(j - actual) < dist) { dist = Math.abs(j - actual); mejor = j; }
      }
      estado.anilloMeta = mejor;
    },
    irALata(indice) {
      const actual = Math.round(estado.anilloMeta);
      const idxActual = ((actual % TOTAL_LATAS) + TOTAL_LATAS) % TOTAL_LATAS;
      let dif = indice - idxActual;
      if (dif > TOTAL_LATAS / 2) dif -= TOTAL_LATAS;
      if (dif < -TOTAL_LATAS / 2) dif += TOTAL_LATAS;
      estado.anilloMeta = actual + dif;
    },
    alClicLata(fn) { alClicLata = fn; },
    colorear(hex) { estado.colorContraluz.set(hex); },
    listo
  };
}
