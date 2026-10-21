// Entrada de parking en Three.js. Unidades en metros. Hueco de la puerta: 6 x 3 m en z = 0; el interior va hacia z negativo.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const movil = matchMedia('(max-width: 700px)').matches;

// ---------- Texturas procedurales (canvas) ----------
function lienzo(w, h, dibuja) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  dibuja(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function ruido(g, w, h, n, a, colores) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = colores[i % colores.length]; g.globalAlpha = Math.random() * a;
    const r = Math.random() * 2.2; g.fillRect(Math.random() * w, Math.random() * h, r, r);
  }
  g.globalAlpha = 1;
}
function manchas(g, w, h, n, color, alfa) {
  for (let i = 0; i < n; i++) {
    const x = Math.random() * w, y = Math.random() * h, r = 20 + Math.random() * 120;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${color},${alfa * Math.random()})`); gr.addColorStop(1, `rgba(${color},0)`);
    g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
}
const hormigon = lienzo(1024, 512, (g, w, h) => {
  g.fillStyle = '#7d7a73'; g.fillRect(0, 0, w, h);
  manchas(g, w, h, 60, '40,38,34', .35); manchas(g, w, h, 40, '200,196,186', .18);
  ruido(g, w, h, 60000, .35, ['#3a3833', '#b4b0a6', '#5e5b55']);
  // juntas de encofrado y latido de berenjenos
  g.strokeStyle = 'rgba(30,28,25,.55)'; g.lineWidth = 3;
  for (let y = 0; y <= h; y += 128) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  for (let x = 0; x <= w; x += 256) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  g.fillStyle = 'rgba(25,24,22,.6)';
  for (let y = 64; y < h; y += 128) for (let x = 64; x < w; x += 128) { g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill(); }
  // chorretones bajo las juntas
  for (let i = 0; i < 40; i++) { const x = Math.random() * w, y = Math.floor(Math.random() * 4) * 128;
    const gr = g.createLinearGradient(0, y, 0, y + 90); gr.addColorStop(0, 'rgba(35,33,30,.35)'); gr.addColorStop(1, 'rgba(35,33,30,0)');
    g.fillStyle = gr; g.fillRect(x, y, 3 + Math.random() * 6, 90); }
});
hormigon.wrapS = hormigon.wrapT = THREE.RepeatWrapping;

const asfalto = lienzo(1024, 1024, (g, w, h) => {
  g.fillStyle = '#26262a'; g.fillRect(0, 0, w, h);
  ruido(g, w, h, 140000, .6, ['#4a4a4e', '#121214', '#6a6a6e']);
  manchas(g, w, h, 30, '0,0,0', .4); // manchas de aceite
});
asfalto.wrapS = asfalto.wrapT = THREE.RepeatWrapping;

function suelo(lineas) { // asfalto + pintura vial; lineas(g, w, h)
  return lienzo(1024, 2048, (g, w, h) => {
    g.drawImage(asfalto.image, 0, 0, w, h / 2); g.drawImage(asfalto.image, 0, h / 2, w, h / 2);
    lineas(g, w, h);
    ruido(g, w, h, 30000, .5, ['#26262a']); // pintura gastada
  });
}

function rotulo() {
  return lienzo(1024, 256, (g, w, h) => {
    g.fillStyle = '#08080a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1565c0'; g.beginPath(); g.roundRect(28, 28, 200, 200, 22); g.fill();
    g.fillStyle = '#fff'; g.font = '700 190px "Barlow Condensed", Arial Narrow, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center';
    g.fillText('P', 128, 136);
    g.textAlign = 'left'; g.shadowColor = '#ff3b5c'; g.shadowBlur = 30; g.fillStyle = '#ffe3e8';
    g.font = '700 150px "Barlow Condensed", Arial Narrow, sans-serif'; g.fillText('PARKING', 270, 110);
    g.shadowBlur = 0; g.fillStyle = '#f5b700'; g.font = '600 56px "Barlow Condensed", Arial Narrow, sans-serif'; g.fillText('MÈDOL · TARRAGONA', 274, 210);
  });
}
function etiqueta(txt, fondo = '#f5b700', tinta = '#000', w = 256, h = 128, tam = 90) {
  return lienzo(w, h, (g) => {
    g.fillStyle = fondo; g.fillRect(0, 0, w, h); g.fillStyle = tinta;
    g.font = `700 ${tam}px "Barlow Condensed", Arial Narrow, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 4);
  });
}
function franjas(w = 256, h = 64) {
  const t = lienzo(w, h, (g) => { g.fillStyle = '#f5b700'; g.fillRect(0, 0, w, h); g.fillStyle = '#111';
    for (let x = -h; x < w + h; x += 48) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 24, h); g.lineTo(x + 24 + h, 0); g.lineTo(x + h, 0); g.fill(); } });
  t.wrapS = THREE.RepeatWrapping; return t;
}

export async function crearEscena(contenedor) {
  try { await document.fonts.load('700 40px "Barlow Condensed"'); } catch { /* sin fuente: usa la de reserva */ }

  const renderer = new THREE.WebGLRenderer({ antialias: !movil, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, movil ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = !movil; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  contenedor.appendChild(renderer.domElement);

  const escena = new THREE.Scene();
  escena.background = new THREE.Color('#0b0d14');
  escena.fog = new THREE.Fog('#0b0d14', 18, 60);
  const camara = new THREE.PerspectiveCamera(movil ? 62 : 50, 1, 0.1, 120);

  escena.add(new THREE.HemisphereLight('#56627f', '#2a2824', 0.9));
  const luna = new THREE.DirectionalLight('#9fb0dd', 0.8); luna.position.set(-6, 9, 16); escena.add(luna);

  // ---------- Exterior ----------
  const matMuro = new THREE.MeshStandardMaterial({ map: hormigon, roughness: .95 });
  const tex = (w, h) => { const t = hormigon.clone(); t.needsUpdate = true; t.repeat.set(w / 8, h / 4); return t; };
  const muro = (w, h, x, y) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, .6), matMuro.clone()); m.material.map = tex(w, h);
    m.position.set(x, y, -.3); m.receiveShadow = true; escena.add(m);
  };
  muro(12, 9, -9, 4.5); muro(12, 9, 9, 4.5); muro(6, 6, 0, 6);

  // marco de franjas del hueco
  const matFranja = new THREE.MeshStandardMaterial({ map: franjas(), roughness: .7 });
  const dintel = new THREE.Mesh(new THREE.BoxGeometry(6.4, .25, .1), matFranja); dintel.position.set(0, 3.12, .05); escena.add(dintel);
  for (const s of [-1, 1]) {
    const j = new THREE.Mesh(new THREE.BoxGeometry(3, .2, .1), matFranja); // girada para que las franjas sigan el marco
    j.position.set(s * 3.1, 1.5, .05); j.rotation.z = Math.PI / 2; escena.add(j);
  }
  const galibo = new THREE.Mesh(new THREE.PlaneGeometry(1.6, .32), new THREE.MeshBasicMaterial({ map: etiqueta('ALTURA MÁX. 2,10 m', '#f5b700', '#000', 512, 100, 64) }));
  galibo.position.set(0, 3.5, .02); escena.add(galibo);

  // rótulo luminoso
  const cartel = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.2, .2), [
    new THREE.MeshStandardMaterial({ color: '#111' }), new THREE.MeshStandardMaterial({ color: '#111' }),
    new THREE.MeshStandardMaterial({ color: '#111' }), new THREE.MeshStandardMaterial({ color: '#111' }),
    new THREE.MeshStandardMaterial({ map: rotulo(), emissive: '#fff', emissiveMap: rotulo(), emissiveIntensity: 1.4 }),
    new THREE.MeshStandardMaterial({ color: '#111' })]);
  cartel.position.set(0, 5.1, .2); escena.add(cartel);
  const luzCartel = new THREE.PointLight('#ff6b80', 6, 7, 2); luzCartel.position.set(0, 5.1, 1.2); escena.add(luzCartel);

  // apliques con cono de luz volumétrico
  const matCono = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { color: { value: new THREE.Color('#ffe2b0') } },
    vertexShader: 'varying float vY; varying vec3 vN; varying vec3 vV; void main(){ vY = position.y; vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
    fragmentShader: 'uniform vec3 color; varying float vY; varying vec3 vN; varying vec3 vV; void main(){ float h = clamp((vY+2.)/4.,0.,1.); float borde = pow(abs(dot(vN,vV)),1.5); gl_FragColor = vec4(color, h*h*borde*.22); }'
  });
  for (const x of [-4.2, 4.2]) {
    const aplique = new THREE.Mesh(new THREE.BoxGeometry(.5, .18, .35), new THREE.MeshStandardMaterial({ color: '#333', emissive: '#fff3d6', emissiveIntensity: 2 }));
    aplique.position.set(x, 3.9, .2); escena.add(aplique);
    const foco = new THREE.SpotLight('#ffe2b0', 60, 14, .55, .6, 1.6); foco.position.set(x, 3.85, .4);
    foco.target.position.set(x, 0, 2.4); escena.add(foco, foco.target);
    foco.castShadow = !movil; foco.shadow.mapSize.set(512, 512);
    const cono = new THREE.Mesh(new THREE.ConeGeometry(1.9, 4, 32, 1, true), matCono);
    cono.position.set(x, 1.85, 1.3); cono.rotation.x = -.5; escena.add(cono);
  }

  // asfalto exterior con marcas viales
  const ext = new THREE.Mesh(new THREE.PlaneGeometry(30, 24), new THREE.MeshStandardMaterial({
    roughness: .55, metalness: .05,
    map: suelo((g, w, h) => {
      g.fillStyle = '#e8e4d6';
      g.fillRect(w * .3, 270, w * .4, 18); // línea de detención delante de la barrera (z ≈ 3 m)
      for (let y = 900; y < h; y += 220) g.fillRect(w / 2 - 6, y, 12, 110); // eje discontinuo de la calle
      g.fillStyle = '#f5b700'; for (let x = w * .3; x < w * .7; x += 44) g.fillRect(x, 300, 22, 14);
      g.fillStyle = '#e8e4d6'; g.beginPath(); g.moveTo(w * .4, 520); g.lineTo(w * .4 + 26, 420); g.lineTo(w * .4 + 52, 520); g.lineTo(w * .4 + 36, 520); g.lineTo(w * .4 + 36, 660); g.lineTo(w * .4 + 16, 660); g.lineTo(w * .4 + 16, 520); g.fill();
    })
  }));
  ext.rotation.x = -Math.PI / 2; ext.position.set(0, 0, 12); ext.receiveShadow = true; escena.add(ext);
  // charco con reflejo (plano casi espejo)
  const charco = new THREE.Mesh(new THREE.CircleGeometry(1.4, 32), new THREE.MeshStandardMaterial({ color: '#1c1c20', roughness: .08, metalness: .3, transparent: true, opacity: .7 }));
  charco.rotation.x = -Math.PI / 2; charco.scale.set(1.6, 1, 1); charco.position.set(-2.2, .005, 4.5); escena.add(charco);
  // acera
  const acera = new THREE.Mesh(new THREE.BoxGeometry(30, .15, 1.6), new THREE.MeshStandardMaterial({ color: '#5d5b56', roughness: .9 }));
  acera.position.set(0, .075, 1.3); escena.add(acera);
  const vado = new THREE.Mesh(new THREE.BoxGeometry(6.6, .16, 1.62), new THREE.MeshStandardMaterial({ color: '#45443f', roughness: .9 }));
  vado.position.set(0, .07, 1.3); escena.add(vado);

  // ---------- Barrera ----------
  const poste = new THREE.Mesh(new THREE.BoxGeometry(.35, 1.1, .35), new THREE.MeshStandardMaterial({ color: '#d8d4ca', roughness: .4 }));
  poste.position.set(3.6, .55 + .15, 2.4); escena.add(poste);
  const lectorLuz = new THREE.Mesh(new THREE.BoxGeometry(.2, .12, .05), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ff2a2a', emissiveIntensity: 3 }));
  lectorLuz.position.set(3.6, 1.05, 2.6); escena.add(lectorLuz);
  const pivote = new THREE.Group(); pivote.position.set(3.6, 1.05, 2.4); escena.add(pivote);
  const brazo = new THREE.Mesh(new THREE.BoxGeometry(5.4, .1, .07), new THREE.MeshStandardMaterial({
    map: lienzo(512, 16, g => { for (let x = 0; x < 512; x += 64) { g.fillStyle = '#d32f2f'; g.fillRect(x, 0, 32, 16); g.fillStyle = '#fafafa'; g.fillRect(x + 32, 0, 32, 16); } }), roughness: .4 }));
  brazo.position.x = -2.75; pivote.add(brazo);

  // ---------- Puerta seccional ----------
  const N = 10, alto = 3 / N;
  const matLama = new THREE.MeshStandardMaterial({ color: '#c3c8cd', metalness: .35, roughness: .45,
    map: lienzo(256, 32, g => { g.fillStyle = '#bfc4c9'; g.fillRect(0, 0, 256, 32); for (let x = 0; x < 256; x += 6) { g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(x, 0, 3, 32); } g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 28, 256, 4); g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(0, 0, 256, 2); }) });
  const lamas = [];
  for (let i = 0; i < N; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(6, alto - .01, .06), matLama); l.castShadow = true; escena.add(l); lamas.push(l); }
  function puerta(p) { // cada lama sube por la guía y gira al techo
    lamas.forEach((l, i) => {
      const s = i * alto + alto / 2 + p * 3.4;
      if (s <= 3) { l.position.set(0, s, .1); l.rotation.x = 0; }
      else { l.position.set(0, 3.05, .1 - (s - 3)); l.rotation.x = -Math.PI / 2; }
    });
  }

  // ---------- Interior ----------
  const L = 46;
  const intSuelo = new THREE.Mesh(new THREE.PlaneGeometry(18, L), new THREE.MeshStandardMaterial({
    roughness: .35, metalness: .1, // hormigón pulido que refleja los fluorescentes
    map: suelo((g, w, h) => {
      g.fillStyle = '#ebe7da';
      const fila = h / 13;
      for (let i = 1; i < 13; i++) { g.fillRect(0, i * fila, w * .3, 8); g.fillRect(w * .7, i * fila, w * .3, 8); } // plazas
      g.fillStyle = '#f5b700'; g.fillRect(w * .3, 0, 8, h); g.fillRect(w * .7 - 8, 0, 8, h);
      g.fillStyle = '#ebe7da';
      for (let y = 200; y < h; y += 420) { g.beginPath(); g.moveTo(w / 2, y); g.lineTo(w / 2 + 40, y + 90); g.lineTo(w / 2 + 14, y + 90); g.lineTo(w / 2 + 14, y + 200); g.lineTo(w / 2 - 14, y + 200); g.lineTo(w / 2 - 14, y + 90); g.lineTo(w / 2 - 40, y + 90); g.fill(); } // la V del lienzo acaba al fondo: flechas hacia dentro
      g.fillStyle = '#1565c0'; g.fillRect(w * .02, fila * 2 + 12, w * .26, fila - 16); // plaza PMR
    })
  }));
  intSuelo.rotation.x = -Math.PI / 2; intSuelo.position.set(0, 0, -L / 2); intSuelo.receiveShadow = true; escena.add(intSuelo);
  const techo = new THREE.Mesh(new THREE.PlaneGeometry(18, L), new THREE.MeshStandardMaterial({ color: '#5c5a55', roughness: 1 }));
  techo.rotation.x = Math.PI / 2; techo.position.set(0, 3.1, -L / 2); escena.add(techo);
  for (const s of [-1, 1]) {
    const pared = new THREE.Mesh(new THREE.PlaneGeometry(L, 3.1), new THREE.MeshStandardMaterial({ map: tex(L, 3.1), roughness: .95, color: '#c9c6bd' }));
    pared.rotation.y = -s * Math.PI / 2; pared.position.set(s * 9, 1.55, -L / 2); escena.add(pared);
    const zocalo = new THREE.Mesh(new THREE.PlaneGeometry(L, .5), new THREE.MeshStandardMaterial({ map: franjas(), roughness: .8 }));
    zocalo.material.map.repeat.set(L / 2, 1); zocalo.rotation.y = -s * Math.PI / 2; zocalo.position.set(s * 8.99, .25, -L / 2); escena.add(zocalo);
  }
  const fondo = new THREE.Mesh(new THREE.PlaneGeometry(18, 3.1), new THREE.MeshStandardMaterial({ map: tex(18, 3.1), color: '#c9c6bd', roughness: .95 }));
  fondo.position.set(0, 1.55, -L); escena.add(fondo);
  const salida = new THREE.Mesh(new THREE.PlaneGeometry(3.2, .6), new THREE.MeshBasicMaterial({ map: etiqueta('SALIDA → P-2', '#1b8f3a', '#fff', 640, 120, 84) }));
  salida.position.set(0, 2.5, -L + .02); escena.add(salida);

  // columnas numeradas
  const geoCol = new THREE.BoxGeometry(.6, 3.1, .6), geoPlaca = new THREE.PlaneGeometry(.5, .32);
  const matCol = new THREE.MeshStandardMaterial({ color: '#d9d6cc', roughness: .8 });
  let n = 1;
  for (let z = -6; z > -L; z -= 8) for (const x of [-4.2, 4.2]) {
    const letra = x < 0 ? 'A' : 'B';
    const col = new THREE.Mesh(geoCol, matCol); col.position.set(x, 1.55, z);
    const placa = new THREE.MeshBasicMaterial({ map: etiqueta(letra + n, '#f5b700', '#111', 256, 160, 120) });
    for (let k = 0; k < 4; k++) { // número en las 4 caras
      const pl = new THREE.Mesh(geoPlaca, placa); pl.rotation.y = k * Math.PI / 2;
      pl.position.set(Math.sin(k * Math.PI / 2) * .31, .45, Math.cos(k * Math.PI / 2) * .31); col.add(pl);
    }
    col.castShadow = true; escena.add(col);
    const base = new THREE.Mesh(new THREE.BoxGeometry(.62, .6, .62), new THREE.MeshStandardMaterial({ map: franjas(), roughness: .7 }));
    base.position.set(x, .3, z); escena.add(base);
    if (x > 0) n++;
  }

  // fluorescentes que se encienden en secuencia
  const tubos = [];
  const geoTubo = new THREE.BoxGeometry(.12, .06, 1.6);
  for (let z = -3; z > -L; z -= 4) for (const x of [-2.2, 2.2, -6.5, 6.5]) {
    const t = new THREE.Mesh(geoTubo, new THREE.MeshStandardMaterial({ color: '#888', emissive: '#e8f4ff', emissiveIntensity: 0 }));
    t.position.set(x, 3.05, z); escena.add(t); tubos.push(t);
  }
  const lucesInt = [-5, -15, -25, -35].map(z => { const p = new THREE.PointLight('#dceeff', 0, 16, 1.6); p.position.set(0, 2.8, z); escena.add(p); return p; });

  // coches aparcados: carrocería, cabina y ruedas
  const geoRueda = new THREE.CylinderGeometry(.33, .33, .22, 18); geoRueda.rotateZ(Math.PI / 2);
  const matRueda = new THREE.MeshStandardMaterial({ color: '#111', roughness: .9 });
  const matCristal = new THREE.MeshStandardMaterial({ color: '#0d1420', metalness: .9, roughness: .1 });
  const colores = ['#9c1c1c', '#e8e8e8', '#1f3b73', '#2b2b2b', '#6d7278', '#c9a227', '#1d5e3a'];
  const coche = (x, z, color) => {
    const g = new THREE.Group();
    const pintura = new THREE.MeshPhysicalMaterial({ color, metalness: .6, roughness: .3, clearcoat: 1, clearcoatRoughness: .1 });
    const cuerpo = new THREE.Mesh(new THREE.BoxGeometry(1.75, .6, 4.2), pintura); cuerpo.position.y = .55; cuerpo.castShadow = true;
    const cabina = new THREE.Mesh(new THREE.BoxGeometry(1.55, .5, 2.2), matCristal); cabina.position.set(0, 1.08, -.15);
    const techoC = new THREE.Mesh(new THREE.BoxGeometry(1.5, .06, 1.7), pintura); techoC.position.set(0, 1.35, -.2);
    g.add(cuerpo, cabina, techoC);
    for (const [rx, rz] of [[-.85, 1.35], [.85, 1.35], [-.85, -1.35], [.85, -1.35]]) { const r = new THREE.Mesh(geoRueda, matRueda); r.position.set(rx, .33, rz); g.add(r); }
    for (const s of [-.6, .6]) { const faro = new THREE.Mesh(new THREE.BoxGeometry(.35, .1, .03), new THREE.MeshStandardMaterial({ color: '#400', emissive: '#a00', emissiveIntensity: .6 })); faro.position.set(s, .7, 2.11 * Math.sign(x)); g.add(faro); }
    g.position.set(x, 0, z); g.rotation.y = Math.PI / 2 * Math.sign(x); escena.add(g);
  };
  const fila = L / 13;
  for (let i = 0; i < 12; i++) {
    if (Math.random() < .7) coche(-6.3, -(i + 1.5) * fila, colores[i % colores.length]);
    if (Math.random() < .6) coche(6.3, -(i + 1.5) * fila, colores[(i + 3) % colores.length]);
  }

  // ---------- Posprocesado: bloom suave ----------
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(escena, camara));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .55, .5, .82);
  if (!movil) composer.addPass(bloom);
  composer.addPass(new OutputPass());

  function tam() {
    const w = contenedor.clientWidth, h = contenedor.clientHeight;
    renderer.setSize(w, h, false); composer.setSize(w, h);
    camara.aspect = w / h; camara.updateProjectionMatrix();
  }
  addEventListener('resize', tam); tam();

  // ---------- Estado según el scroll (p: 0..1) ----------
  const tramo = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));
  const suave = t => t * t * (3 - 2 * t);
  let p = 0, sucio = true;
  function aplicar() {
    puerta(suave(tramo(p, 0, .3)));
    pivote.rotation.z = -suave(tramo(p, .18, .32)) * Math.PI * .48;
    lectorLuz.material.emissive.set(p > .18 ? '#22ff66' : '#ff2a2a');
    const enc = tramo(p, .28, .7);
    tubos.forEach((t, i) => { // encendido escalonado con parpadeo de cebador
      const k = enc * tubos.length - i * .8;
      t.material.emissiveIntensity = k <= 0 ? 0 : k < 1 ? (Math.sin(k * 40) > 0 ? 2.4 : .2) : 2.4;
    });
    lucesInt.forEach((l, i) => { l.intensity = 14 * tramo(enc, i * .2, i * .2 + .25); });
    // dolly: de la calle al interior, bajando un poco la mirada en la rampa
    const d = suave(tramo(p, .22, 1));
    camara.position.set(Math.sin(d * 3) * .3, 1.7 - d * .25, 13 - d * 40);
    camara.lookAt(0, 1.6 - d * .3, camara.position.z - 10);
    sucio = true;
  }
  aplicar();

  let visible = true, t0 = performance.now();
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(contenedor);
  renderer.setAnimationLoop(() => {
    if (!visible) return;
    // parpadeo leve del neón; solo redibuja si cambia algo o cada ~1/15 s por el neón
    const now = performance.now();
    if (!sucio && now - t0 < 66) return;
    t0 = now;
    cartel.material[4].emissiveIntensity = Math.random() < .02 ? .6 : 1.4;
    composer.render(); sucio = false;
  });

  return { set progreso(v) { p = v; aplicar(); } };
}
