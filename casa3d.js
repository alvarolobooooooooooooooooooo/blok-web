/*
  casa3d.js — «Tu casa, cuidada»: la casa en 3D que se recorre al bajar (sección #tu-casa).
  La cámara de la página vuela de la vista general a cada cámara BloK (cochera, entrada y la
  esquina alta, que se ve de noche) y termina con las tres juntas. El avance sale del scroll
  (no del tiempo), suavizado para que se sienta de cine.

  Modelo: modelos/casa.glb — la casa de Meshy (3.1 M triángulos, 102 MB) reducida en Blender a
  300 mil triángulos con Draco y texturas WebP (2.7 MB). Coordenadas glTF: x derecha, y arriba,
  z hacia el frente; la casa mide 1.54 de ancho (1 unidad ≈ 10 m) y su frente mira a +z.
  Las cámaras BloK son modelos sencillos hechos aquí (cuerpo blanco, cara negra, antenas), sin marca.
  Los que llegan (2026-12-21) son de Quaternius, licencia CC0 (dominio público, sacados de poly.pizza):
    modelos/hilux.glb   — Toyota Hilux (Meshy, del usuario, 2026-12-21): entra a la cochera. Reducida en Blender de 1.18 M a
                          30 mil triángulos, con la oclusión (sombras de contacto) horneada en el color. Las llantas son
                          las originales: solo el rin (radio 0.092, centro medido en una vista lateral: z −0.216) se
                          separó en Blender (Rueda_DI/DD/TI/TD, origen en su eje) y gira; el hule negro (radio 0.15) se queda. En su archivo el
                          frente mira a −x, mide 1.904 de largo y las llantas giran sobre z.
    modelos/persona.glb — «Man» (poly.pizza/m/HMnuH5geEG), con sus animaciones de caminar y de pie: es Carlos
                          (sube las gradas hasta la puerta) y, con ropa oscura, el extraño que llega de noche.

  Si el navegador no tiene WebGL, la sección se queda como lista de pasos (estilos .casa3d sin .con-3d).

  Fluido en cualquier teléfono (2026-12-21): tres niveles según el aparato y un regulador que mide los cuadros.
    2 · computadora: casa de 300 mil triángulos, reflejo, sombras suaves, hasta 1.5× de resolución.
    1 · celular: iPhone con la casa completa a 3×; Android con modelos/casa-movil.glb (110 mil triángulos, texturas a la
        mitad, 1 MB) a 2×; reflejo más chico.
    0 · celular sencillo (≤ 4 núcleos, ≤ 3 GB de memoria o una tarjeta gráfica vieja): sin reflejo ni sombra de noche, 1×.
  Si aun así no da (< 45 cuadros por segundo un buen rato), baja sola la resolución, luego apaga el reflejo y al final
  dibuja a 30 cuadros. Nunca se dibuja a más de 60 (las pantallas de 120 Hz gastarían el doble de batería).
  Si el teléfono se queda sin memoria y pierde el WebGL, la sección vuelve a la lista de pasos.
*/
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { clone as clonarConEsqueleto } from 'three/addons/utils/SkeletonUtils.js';

const seccion = document.getElementById('tu-casa');
const lienzo = seccion && seccion.querySelector('.casa3d-lienzo');

function hayWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGL2RenderingContext && c.getContext('webgl2'));
  } catch (e) {
    return false;
  }
}

if (seccion && lienzo && hayWebGL()) {
  // Se decide YA (no al llegar), para que la sección no cambie de alto mientras alguien baja
  seccion.classList.add('con-3d');
  iniciar();
}

function iniciar() {
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pasos = [...seccion.querySelectorAll('.casa3d-paso')];
  const chips = [...seccion.querySelectorAll('.casa3d-chip')];
  const puntos = [...seccion.querySelectorAll('.casa3d-puntos li')];
  const carga = seccion.querySelector('.casa3d-carga');
  const fijo = seccion.querySelector('.casa3d-fijo');

  /* ── Guion: dónde está cada cosa (coordenadas del modelo, medidas con rayos en Blender) ── */
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const CAMARAS = [
    // cochera: bajo la losa, en la esquina, mirando la entrada de los carros
    { pos: V(-0.47, -0.035, 0.545), mira: V(-0.3, -0.24, 0.98), largo: 0.42 },
    // entrada: sobre la puerta de madera, mirando las gradas
    { pos: V(0.31, 0.02, 0.372), mira: V(0.12, -0.2, 0.86), largo: 0.46 },
    // esquina alta: en la columna blanca, bajo el techo, cuida todo el frente
    { pos: V(0.535, 0.33, 0.6), mira: V(-0.05, -0.24, 0.98), largo: 0.62 },
  ];
  // Tomas de la cámara de la página: posición, a dónde mira y apertura (FOV vertical)
  const TOMA = {
    general: { pos: V(-2.0, 1.12, 3.3), mira: V(0, -0.1, 0.2), fov: 30 },
    cochera: { pos: V(-0.78, 0.16, 1.55), mira: V(-0.36, -0.12, 0.62), fov: 34 },
    entrada: { pos: V(0.95, 0.08, 1.15), mira: V(0.22, -0.08, 0.55), fov: 34 },
    noche: { pos: V(1.1, 0.45, 1.75), mira: V(0.15, -0.04, 0.5), fov: 34 },
    final: { pos: V(0.45, 1.6, 3.3), mira: V(0, -0.1, 0.2), fov: 30 },
  };
  // Avance 0..1 de la sección → toma. Entre dos llaves se pasa con easeInOut; dos llaves iguales = se queda quieta
  const LLAVES = [
    [0.0, 'general'], [0.13, 'general'],
    [0.25, 'cochera'], [0.37, 'cochera'],
    [0.49, 'entrada'], [0.61, 'entrada'],
    [0.73, 'noche'], [0.84, 'noche'],
    [0.95, 'final'], [1.0, 'final'],
  ];
  // Cuándo se ve cada texto (inicio y fin de su tramo) y qué cámara se enciende
  const TRAMOS = [[0, 0.16], [0.21, 0.41], [0.45, 0.65], [0.69, 0.88], [0.91, 1.0]];
  const NOCHE = [0.64, 0.73, 0.86, 0.93]; // entra la noche, ya es de noche, empieza a amanecer, de día

  const suave = (a) => (a < 0.5 ? 4 * a * a * a : 1 - Math.pow(-2 * a + 2, 3) / 2);
  const entre = (a, b, x) => Math.min(1, Math.max(0, (x - a) / (b - a)));

  /* ── Nivel de calidad del aparato ── */
  const ligero = matchMedia('(max-width: 979.98px), (pointer: coarse)').matches; // celular o tableta
  const nucleos = navigator.hardwareConcurrency || 4;
  const memoria = navigator.deviceMemory || 4; // (Safari no lo dice: se toma como 4)
  let nivel = ligero ? 1 : 2;
  let gpu = '';
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    const info = gl && gl.getExtension('WEBGL_debug_renderer_info');
    gpu = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
    gl && gl.getExtension('WEBGL_lose_context')?.loseContext();
  } catch (e) { /* sin datos */ }
  // iPhone/iPad/Mac: Safari dice menos núcleos de los que hay (y nunca la memoria), así que ahí no se usan para bajar el nivel
  const apple = /Apple/i.test(gpu) || /iPhone|iPad|Macintosh/.test(navigator.userAgent);
  if (!apple && (nucleos <= 4 || memoria <= 3)) nivel = Math.min(nivel, ligero ? 0 : 1);
  {
    // tarjetas gráficas de teléfonos viejos o baratos, y el dibujo por software (sin tarjeta)
    if (/Mali-(4|T[67])|Mali-G(31|51|52|57|68)|Adreno \(TM\) [1-5]\d\d|Adreno \(TM\) 6[01]\d|PowerVR|SwiftShader|llvmpipe|Software/i.test(gpu)) nivel = 0;
  }
  seccion.classList.toggle('casa3d--sencillo', nivel === 0);
  seccion.dataset.nivel = nivel; // (para revisar en el inspector)
  const TOPE_PR = [1, apple && ligero ? 3 : 2, 2][nivel]; // iPhone a su resolución real (3×); Android bueno a 2× // computadora: a la resolución real de la pantalla Retina (a 1.5× se veía pixeleado)
  const PISO_PR = nivel > 0 ? 1 : 0.75; // más abajo se ve en cuadritos
  let escalaPR = 1; // la baja el regulador si no da

  /* ── Render ── */
  // en pantallas finas (≥ 1.5×) el suavizado de orillas no se nota y cuesta mucho
  const render = new THREE.WebGLRenderer({ canvas: lienzo, antialias: nivel > 0 && Math.min(devicePixelRatio, TOPE_PR) < 1.5, alpha: true, powerPreference: 'high-performance' });
  render.setPixelRatio(Math.min(devicePixelRatio, TOPE_PR));
  render.outputColorSpace = THREE.SRGBColorSpace;
  render.toneMapping = THREE.ACESFilmicToneMapping;
  render.toneMappingExposure = 0.9;
  // Sombras de verdad. Las luces y la casa no se mueven: el mapa de sombras se calcula una sola vez (al cargar)
  render.shadowMap.enabled = true;
  render.shadowMap.type = nivel === 2 ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  render.shadowMap.autoUpdate = false;
  const escena = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(render);
  escena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  escena.environmentIntensity = 0.45;
  const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 50);

  const cielo = new THREE.HemisphereLight(0xdfe8ff, 0x1a1a1a, 0.9);
  escena.add(cielo);
  // el sol, alto y desde el frente a la izquierda: la losa y el techo echan sombra sobre la fachada
  const sol = new THREE.DirectionalLight(0xfff4e6, 2.1);
  sol.position.set(-2.7, 2.5, 1.7);
  sol.target.position.set(0, -0.15, 0.2);
  sol.castShadow = true;
  sol.shadow.mapSize.setScalar([1024, 2048, 4096][nivel]);
  Object.assign(sol.shadow.camera, { left: -1.35, right: 1.35, top: 1.35, bottom: -1.35, near: 1.5, far: 7.5 });
  sol.shadow.bias = -0.0003;
  sol.shadow.normalBias = 0.0035;
  escena.add(sol, sol.target);
  // de noche: luz fría de la esquina alta (la visión nocturna) y una luna azul
  const luzNoche = new THREE.SpotLight(0xdff7ff, 0, 3.2, 0.75, 0.55, 1.2);
  luzNoche.position.copy(CAMARAS[2].pos);
  luzNoche.target.position.copy(CAMARAS[2].mira);
  luzNoche.castShadow = nivel > 0; // las plantas y la jardinera echan sombra larga con la luz de la cámara
  luzNoche.shadow.mapSize.setScalar(1024);
  luzNoche.shadow.bias = -0.0004;
  luzNoche.shadow.normalBias = 0.003;
  luzNoche.shadow.camera.near = 0.02;
  escena.add(luzNoche, luzNoche.target);
  const luna = new THREE.DirectionalLight(0x6f8cff, 0);
  luna.position.set(-2, 2.5, 1.5);
  escena.add(luna);

  // Piso: negro brillante que refleja la casa (se apaga hacia la orilla), la sombra del sol encima
  // y un degradado oscuro bajo la base (contacto)
  const PISO_Y = -0.4;
  const espejo = new Reflector(new THREE.CircleGeometry(2.6, 96), {
    textureWidth: 512,
    textureHeight: 512,
    multisample: 0, // va borroso: el suavizado no se notaría
    shader: {
      name: 'PisoBrillante',
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uFuerza: { value: 0.32 }, uRadio: { value: 2.3 } },
      vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec2 vP;
        #include <common>
        #include <logdepthbuf_pars_vertex>
        void main(){ vUv = textureMatrix * vec4(position, 1.0); vP = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          #include <logdepthbuf_vertex>
        }`,
      fragmentShader: `uniform vec3 color; uniform sampler2D tDiffuse; uniform float uFuerza; uniform float uRadio; varying vec4 vUv; varying vec2 vP;
        #include <logdepthbuf_pars_fragment>
        void main(){
          #include <logdepthbuf_fragment>
          // un poco borroso: cinco muestras alrededor
          vec2 d = vec2(0.0018, 0.0);
          vec4 b = texture2DProj(tDiffuse, vUv) * 0.4
            + texture2DProj(tDiffuse, vUv + vec4(d.xy * vUv.w, 0., 0.)) * 0.15 + texture2DProj(tDiffuse, vUv - vec4(d.xy * vUv.w, 0., 0.)) * 0.15
            + texture2DProj(tDiffuse, vUv + vec4(d.yx * vUv.w, 0., 0.)) * 0.15 + texture2DProj(tDiffuse, vUv - vec4(d.yx * vUv.w, 0., 0.)) * 0.15;
          float borde = smoothstep(1.0, 0.25, length(vP) / uRadio);
          gl_FragColor = vec4(b.rgb * uFuerza * borde, borde);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    },
  });
  espejo.material.transparent = true;
  espejo.rotation.x = -Math.PI / 2;
  espejo.position.y = PISO_Y - 0.0015;
  espejo.visible = nivel > 0; // el reflejo dibuja la casa otra vez: en un teléfono sencillo no va
  escena.add(espejo);
  const pisoSombra = new THREE.Mesh(new THREE.CircleGeometry(2.6, 96), new THREE.ShadowMaterial({ opacity: 0.7 }));
  pisoSombra.rotation.x = -Math.PI / 2;
  pisoSombra.position.y = PISO_Y - 0.0005;
  pisoSombra.receiveShadow = true;
  escena.add(pisoSombra);
  const texContacto = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const r = g.createRadialGradient(128, 128, 10, 128, 128, 128);
    r.addColorStop(0, 'rgba(0,0,0,.7)');
    r.addColorStop(0.6, 'rgba(0,0,0,.35)');
    r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  })();
  {
    const contacto = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 2.5),
      new THREE.MeshBasicMaterial({ map: texContacto, transparent: true, depthWrite: false })
    );
    contacto.rotation.x = -Math.PI / 2;
    contacto.position.set(0, PISO_Y - 0.001, 0.02);
    escena.add(contacto);
  }

  /* ── Las cámaras BloK: modelo sencillo + cono de visión que barre ── */
  const VERDE = new THREE.Color('#2ed901');
  const matCuerpo = new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.35, metalness: 0 });
  const matCara = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.15, metalness: 0.2 });
  const matLente = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.05, metalness: 0.6, emissive: 0x0b1a3a, emissiveIntensity: 0.6 });
  const matLuz = new THREE.MeshBasicMaterial({ color: VERDE });

  function camaraBlok() {
    // Medidas en «cm» y luego se escala: una cámara de verdad mide ~10 cm, aquí se agranda para que se lea
    const g = new THREE.Group();
    const cuerpo = new THREE.Mesh(new THREE.CapsuleGeometry(3.2, 5, 6, 20), matCuerpo);
    cuerpo.rotation.x = Math.PI / 2; // el largo del cuerpo hacia donde mira (+z)
    g.add(cuerpo);
    const cara = new THREE.Mesh(new THREE.CircleGeometry(2.9, 32), matCara);
    cara.position.z = 5.75;
    g.add(cara);
    const lente = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 0.8, 24), matLente);
    lente.rotation.x = Math.PI / 2;
    lente.position.z = 5.9;
    g.add(lente);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 8), matLuz);
    led.position.set(0, -1.9, 5.85);
    g.add(led);
    for (const lado of [-1, 1]) {
      const antena = new THREE.Mesh(new THREE.BoxGeometry(1.1, 7, 0.5), matCuerpo);
      antena.position.set(lado * 3.3, 3.6, -1.6);
      antena.rotation.z = -lado * 0.35;
      g.add(antena);
    }
    const brazo = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 4, 12), matCuerpo);
    brazo.rotation.x = Math.PI / 2;
    brazo.position.z = -6;
    g.add(brazo);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.8, 24), matCuerpo);
    base.rotation.x = Math.PI / 2;
    base.position.z = -8.2;
    g.add(base);
    g.scale.setScalar(0.0032);
    return g;
  }

  // Cono de visión: verde que se desvanece con la distancia + una franja que barre hacia afuera
  function conoVision(largo) {
    const radio = largo * Math.tan(THREE.MathUtils.degToRad(34));
    const geo = new THREE.ConeGeometry(radio, largo, ligero ? 40 : 64, 1, true);
    geo.translate(0, -largo / 2, 0); // la punta en el origen
    geo.rotateX(-Math.PI / 2); // la boca hacia +z (lookAt apunta +z)
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      uniforms: { uColor: { value: VERDE }, uT: { value: 0 }, uFuerza: { value: 0 }, uLargo: { value: largo } },
      vertexShader: `varying float vD; varying vec3 vN; varying vec3 vV; uniform float uLargo;
        void main(){ vD = position.z / uLargo; vec4 mv = modelViewMatrix * vec4(position,1.); vV = normalize(-mv.xyz);
          vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying float vD; varying vec3 vN; varying vec3 vV; uniform vec3 uColor; uniform float uT; uniform float uFuerza;
        void main(){
          float borde = pow(1.0 - abs(dot(vN, vV)), 1.6);          // más visible en la silueta del cono
          float cae = pow(1.0 - clamp(vD, 0., 1.), 1.3);            // se apaga al alejarse
          float barre = smoothstep(.08, 0., abs(fract(uT * .55) - vD)) * .9; // franja que sale de la cámara
          float a = clamp((borde * .5 + .16 + barre) * cae * uFuerza, 0., .85);
          gl_FragColor = vec4(uColor + barre * .35, a);
        }`,
    });
    return new THREE.Mesh(geo, mat);
  }

  const camaras = CAMARAS.map((c) => {
    const modelo = camaraBlok();
    modelo.position.copy(c.pos);
    modelo.lookAt(c.mira);
    const cono = conoVision(c.largo);
    cono.position.copy(c.pos);
    cono.lookAt(c.mira);
    const halo = new THREE.PointLight(0x2ed901, 0, 0.35, 2);
    halo.position.copy(c.pos);
    modelo.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    escena.add(modelo, cono, halo);
    return { modelo, cono, halo, fuerza: 0 };
  });


  /* ── Los que llegan: el carro (cochera), Carlos (entrada) y el extraño (de noche) ──
     Cada uno sigue un camino de puntos (x, z) según el avance del scroll; la altura sale del piso de la casa,
     medido con rayos en Blender (rejilla de 5 cm, x de -0.45 a 0.45, z de 0.20 a 0.95). Sus sombras son
     manchas suaves (el mapa de sombras es fijo: volver a calcularlo cada cuadro costaría mucho en un teléfono) */
  const ALT = [
    [-.246, -.246, -.246, -.246, -.246, -.246, -.246, -.246, -.248, -.232, -.203, -.203, -.203, -.398, -.398, -.197, -.074, -.093, -.198],
    [-.247, -.247, -.247, -.247, -.247, -.247, -.247, -.247, -.250, -.232, -.203, -.203, -.203, -.398, -.398, -.197, -.079, -.104, -.198],
    [-.248, -.248, -.248, -.248, -.248, -.248, -.248, -.248, -.250, -.232, -.203, -.203, -.203, -.398, -.398, -.197, -.198, -.198, -.198],
    [-.249, -.249, -.249, -.249, -.249, -.249, -.249, -.249, -.250, -.232, -.203, -.203, -.203, -.398, -.398, -.197, -.198, -.197, -.198],
    [-.250, -.250, -.250, -.250, -.250, -.250, -.250, -.250, -.251, -.232, -.203, -.203, -.203, -.203, -.203, -.202, -.202, -.202, -.202],
    [-.251, -.251, -.251, -.251, -.251, -.251, -.251, -.251, -.252, -.232, -.203, -.203, -.203, -.203, -.203, -.202, -.202, -.202, -.202],
    [-.251, -.251, -.251, -.251, -.251, -.251, -.251, -.251, -.252, -.232, -.203, -.203, -.203, -.203, -.203, -.202, -.202, -.202, -.202],
    [-.252, -.252, -.252, -.252, -.252, -.252, -.252, -.252, -.251, -.232, -.203, -.203, -.202, -.202, -.202, -.202, -.202, -.202, -.202],
    [-.253, -.253, -.253, -.253, -.253, -.253, -.253, -.253, -.252, -.252, -.190, -.191, -.194, -.214, -.214, -.214, -.214, -.214, -.214],
    [-.254, -.254, -.254, -.254, -.254, -.254, -.254, -.254, -.255, -.255, -.198, -.193, -.194, -.255, -.227, -.227, -.227, -.227, -.227],
    [-.255, -.255, -.255, -.255, -.255, -.255, -.255, -.255, -.167, -.166, -.116, -.217, -.244, -.101, -.220, -.220, -.220, -.220, -.220],
    [-.257, -.257, -.257, -.257, -.257, -.257, -.257, -.257, -.136, -.132, -.139, -.214, -.212, -.169, -.232, -.232, -.232, -.232, -.232],
    [-.258, -.258, -.258, -.258, -.258, -.258, -.258, -.258, -.136, -.130, -.141, -.226, -.247, -.246, -.246, -.246, -.246, -.246, -.246],
    [-.259, -.259, -.259, -.259, -.259, -.259, -.259, -.259, -.163, -.140, -.164, -.264, -.260, -.260, -.260, -.260, -.260, -.260, -.260],
    [-.260, -.260, -.260, -.260, -.260, -.260, -.260, -.260, -.263, -.264, -.263, -.260, -.260, -.260, -.260, -.260, -.260, -.260, -.260],
    [-.270, -.270, -.270, -.270, -.270, -.270, -.270, -.270, -.270, -.270, -.270, -.270, -.270, -.270, -.270, -.270, -.270, -.270, -.270],
  ];
  function altura(x, z) {
    const fx = Math.min(18, Math.max(0, (x + 0.45) / 0.05)), fz = Math.min(15, Math.max(0, (z - 0.2) / 0.05));
    const x0 = Math.floor(fx), z0 = Math.floor(fz), x1 = Math.min(18, x0 + 1), z1 = Math.min(15, z0 + 1);
    const tx = fx - x0, tz = fz - z0;
    const a = ALT[z0][x0], b = ALT[z0][x1], c = ALT[z1][x0], d = ALT[z1][x1];
    return (a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz;
  }
  // Camino: puntos (x, z) y el tramo del avance en que se recorre; con frenado al llegar
  function sobreCamino(puntos, p, desde, hasta, salida) {
    const largos = [];
    let total = 0;
    for (let i = 1; i < puntos.length; i++) { const l = Math.hypot(puntos[i][0] - puntos[i - 1][0], puntos[i][1] - puntos[i - 1][1]); largos.push(l); total += l; }
    let d = salida(entre(desde, hasta, p)) * total;
    let i = 0;
    while (i < largos.length - 1 && d > largos[i]) { d -= largos[i]; i++; }
    const t = Math.min(1, d / largos[i]);
    const [ax, az] = puntos[i], [bx, bz] = puntos[i + 1];
    return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, rumbo: Math.atan2(bx - ax, bz - az) };
  }
  const frena = (t) => 1 - Math.pow(1 - t, 2.2);
  const parejo = (t) => t;

  const ACTORES = {
    // entra de la calle a la cochera, de reversa no: de frente hacia el fondo (−z)
    carro: { camino: [[-0.28, 0.98], [-0.28, 0.4]], tramo: [0.22, 0.36], ver: [0.215, 2], salida: frena },
    // sube las gradas y entra por la puerta de madera
    carlos: { camino: [[0.1, 0.93], [0.3, 0.74], [0.26, 0.5], [0.23, 0.4]], tramo: [0.47, 0.6], ver: [0.465, 0.625], salida: parejo },
    // llega por el frente, se acerca a la jardinera y se queda mirando la casa
    extrano: { camino: [[-0.3, 0.94], [0.08, 0.93], [0.27, 0.86]], tramo: [0.735, 0.82], ver: [0.73, 0.9], salida: frena },
  };
  const actores = {};

  function manchaSombra(ancho, largo, fuerza) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(ancho, largo), new THREE.MeshBasicMaterial({ map: texContacto, transparent: true, depthWrite: false, opacity: fuerza }));
    m.rotation.x = -Math.PI / 2;
    m.renderOrder = 1;
    return m;
  }
  // Materiales propios (para el desvanecido y la ropa del extraño)
  function materialesPropios(raiz, colores) {
    const mats = [];
    raiz.traverse((o) => {
      if (!o.isMesh) return;
      o.material = o.material.clone();
      if (colores && colores[o.material.name]) o.material.color.set(colores[o.material.name]);
      o.material.metalness = 0;
      o.material.transparent = true;
      o.frustumCulled = false; // (la caja de un personaje animado no sigue a los huesos)
      mats.push(o.material);
    });
    return mats;
  }

  function cargarActores() {
    cargador.load('modelos/hilux.glb?v=6', (gltf) => {
      const modelo = gltf.scene;
      const escala = 0.5 / 1.904; // 5 m de largo
      modelo.scale.setScalar(escala);
      modelo.rotation.y = Math.PI / 2; // el frente (−x en el archivo) hacia +z, como los demás
      const caja = new THREE.Box3().setFromObject(modelo);
      modelo.position.y = -caja.min.y; // las llantas en el piso
      const ruedas = [];
      modelo.traverse((o) => {
        if (o.isMesh) o.castShadow = false;
        // (aro + hule son dos materiales: el nodo Rueda_* es un grupo con dos mallas; gira el grupo)
        if (/^Rueda/.test(o.name) && !/^Rueda/.test(o.parent?.name || '')) ruedas.push(o);
      });
      const grupo = new THREE.Group();
      grupo.add(modelo);
      const sombra = manchaSombra(0.3, 0.62, 0.95);
      escena.add(grupo, sombra);
      const mats = materialesPropios(modelo);
      mats.forEach((m) => { m.envMapIntensity = 1.3; }); // pintura blanca: que agarre algo del cielo
      // giran sobre su eje (z del archivo): hacia adelante (−x) es +z
      actores.carro = { grupo, sombra, mats, antes: null, cabeza: 0.23, ruedas, radio: 0.15 * escala, eje: 'z' };
      pedir();
    });
    cargador.load('modelos/persona.glb?v=1', (gltf) => {
      gltf.scene.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh) o.visible = false; }); // una esfera suelta del archivo
      const caja = new THREE.Box3().setFromObject(gltf.scene, true);
      const escala = 0.178 / (caja.max.y - caja.min.y); // 1.78 m
      const clip = (n) => gltf.animations.find((a) => a.name.endsWith(n));
      for (const [nombre, colores] of [['carlos', null], ['extrano', { Shirt: '#16181c', Pants: '#22252b', Hair: '#0c0c0c', Socks: '#101010' }]]) {
        const modelo = clonarConEsqueleto(gltf.scene);
        modelo.scale.setScalar(escala);
        const grupo = new THREE.Group();
        grupo.add(modelo);
        const mezcla = new THREE.AnimationMixer(modelo);
        const caminar = mezcla.clipAction(clip('_Walk')).play();
        const quieto = mezcla.clipAction(clip('_Idle')).play();
        caminar.setEffectiveWeight(0);
        const sombra = manchaSombra(0.1, 0.1, 0.8);
        escena.add(grupo, sombra);
        actores[nombre] = { grupo, sombra, mats: materialesPropios(modelo, colores), mezcla, caminar, quieto, paso: 0, antes: null, cabeza: 0.205 };
      }
      pedir();
    });
  }

  // Mueve a cada uno según el avance; devuelve dónde va su cabeza (para pegarle su aviso)
  const anclaActor = {};
  function moverActores(p, dt) {
    for (const nombre in ACTORES) {
      const a = actores[nombre];
      if (!a) continue;
      const g = ACTORES[nombre];
      const opacidad = Math.min(entre(g.ver[0], g.ver[0] + 0.02, p), 1 - entre(g.ver[1] - 0.02, g.ver[1], p));
      const ve = opacidad > 0.001;
      a.grupo.visible = a.sombra.visible = ve;
      if (!ve) { a.antes = null; delete anclaActor[nombre]; continue; }
      for (const m of a.mats) { m.opacity = opacidad; m.depthWrite = opacidad > 0.98; }
      const pos = sobreCamino(g.camino, p, g.tramo[0], g.tramo[1], g.salida);
      const y = altura(pos.x, pos.z);
      a.grupo.position.set(pos.x, y, pos.z);
      a.sombra.position.set(pos.x, y + 0.002, pos.z);
      a.sombra.material.opacity = opacidad * (nombre === 'carro' ? 0.9 : 0.8);
      // al terminar el camino, el extraño se voltea despacio hacia la casa; los demás miran hacia donde van
      const llego = p >= g.tramo[1];
      const rumbo = nombre === 'extrano' && llego ? Math.PI * 0.92 : pos.rumbo;
      const dif = Math.atan2(Math.sin(rumbo - a.grupo.rotation.y), Math.cos(rumbo - a.grupo.rotation.y));
      a.grupo.rotation.y += a.antes ? dif * Math.min(1, dt * 6) : dif;
      a.sombra.rotation.z = a.grupo.rotation.y;
      // lo que avanzó en este cuadro (y para las llantas, con signo: hacia atrás si se sube el scroll)
      const avanzo = a.antes ? Math.hypot(pos.x - a.antes.x, pos.z - a.antes.z) : 0;
      const haciaDelante = a.antes ? (pos.x - a.antes.x) * Math.sin(a.grupo.rotation.y) + (pos.z - a.antes.z) * Math.cos(a.grupo.rotation.y) : 0;
      a.antes = pos;
      if (a.ruedas) a.ruedas.forEach((r) => { r.rotation[a.eje] += haciaDelante / a.radio; });
      if (a.mezcla) {
        // camina mientras avanza (al ritmo de lo que avanza), si no, se queda de pie
        const vel = dt > 0 ? avanzo / dt : 0;
        a.paso += ((vel > 0.01 ? 1 : 0) - a.paso) * Math.min(1, dt * 8);
        a.caminar.setEffectiveWeight(a.paso);
        a.quieto.setEffectiveWeight(1 - a.paso);
        a.caminar.timeScale = Math.min(1.8, Math.max(0.6, vel / 0.16));
        a.mezcla.update(dt);
      }
      anclaActor[nombre] = new THREE.Vector3(pos.x, y + (a.cabeza || 0.16), pos.z);
    }
  }

  /* ── La casa ── */
  const draco = new DRACOLoader().setDecoderPath('vendor/three/draco/');
  const cargador = new GLTFLoader().setDRACOLoader(draco);
  let casa = null;
  let cajaCasa = null;
  let casaLista = 0; // cuándo terminó de cargar la casa (el regulador espera un rato)
  let matsCasa = [];
  function cargarCasa(intento = 0) {
    cargador.load(
      ligero && !(apple && nivel > 0) ? 'modelos/casa-movil.glb?v=1' : 'modelos/casa.glb?v=1', // el iPhone aguanta la casa completa (texturas enteras)
      (gltf) => {
        casa = gltf.scene;
        casa.traverse((o) => {
          if (o.isMesh) {
            const m = o.material;
            // Meshy marca todo como metal; una casa es pintura y concreto
            m.metalness = 0;
            m.envMapIntensity = 1.15;
            o.castShadow = true;
            o.receiveShadow = true;
            // la losa y los techos son de doble cara en Meshy: la sombra se calcula con la cara de atrás (menos acné)
            m.shadowSide = THREE.BackSide;
            if (m.map) m.map.anisotropy = Math.min(render.capabilities.getMaxAnisotropy(), nivel === 2 ? 8 : 4);
            matsCasa.push(m);
          }
        });
        escena.add(casa);
        cajaCasa = new THREE.Box3().setFromObject(casa);
        casaLista = performance.now();
        encuadre = null;
        // Sombras de contacto horneadas en Blender (rincones, bajo la losa y los techos): solo tocan la luz ambiente
        new THREE.TextureLoader().load('modelos/casa-ao.webp?v=1', (ao) => {
          ao.flipY = false;
          ao.channel = 0;
          matsCasa.forEach((m) => { m.aoMap = ao; m.aoMapIntensity = 1; m.needsUpdate = true; });
          render.shadowMap.needsUpdate = true;
          pedir();
        });
        render.shadowMap.needsUpdate = true;
        fijo.classList.add('listo');
        cargarActores(); // después de la casa, para no retrasarla
        pedir();
      },
      (e) => {
        if (carga && e.total) carga.style.setProperty('--avance', (e.loaded / e.total).toFixed(3));
      },
      () => (intento < 2 ? setTimeout(() => cargarCasa(intento + 1), 1500) : seccion.classList.remove('con-3d')) // sin casa, la lista de pasos
    );
  }

  /* ── Avance por scroll ── */
  let meta = 0; // avance pedido por el scroll
  let avance = 0; // avance suavizado que se dibuja
  function leerScroll() {
    const r = seccion.getBoundingClientRect();
    const recorrido = r.height - innerHeight;
    meta = recorrido > 0 ? Math.min(1, Math.max(0, -r.top / recorrido)) : 0;
  }

  function toma(p) {
    let i = 0;
    while (i < LLAVES.length - 2 && p > LLAVES[i + 1][0]) i++;
    const [pa, a] = LLAVES[i];
    const [pb, b] = LLAVES[i + 1];
    const t = suave(entre(pa, pb, p));
    const A = TOMA[a], B = TOMA[b];
    return {
      pos: A.pos.clone().lerp(B.pos, t),
      mira: A.mira.clone().lerp(B.mira, t),
      fov: A.fov + (B.fov - A.fov) * t,
    };
  }

  function opacidadTramo(i, p) {
    const [a, b] = TRAMOS[i];
    const f = 0.035;
    if (i === 0) return 1 - entre(b - f, b, p);
    if (i === TRAMOS.length - 1) return entre(a, a + f, p);
    return Math.min(entre(a, a + f, p), 1 - entre(b - f, b, p));
  }

  const proy = new THREE.Vector3();
  const ANCLAS_CHIP = [V(-0.36, -0.12, 0.8), V(0.2, -0.02, 0.62), V(0.02, -0.14, 0.88)];
  const tamaño = { w: 0, h: 0 };
  const anchoChip = [];

  // Celular: dónde termina el texto del arranque (la casa va en el hueco de abajo, nunca encima de los botones)
  let abajoTexto = 0;
  let encuadre = null; // { k, dx, dy }: zoom y corrimiento del arranque en el celular
  const medirTexto = () => {
    abajoTexto = pasos[0] ? pasos[0].offsetTop + pasos[0].offsetHeight : 0;
    encuadre = null;
    pedir();
  };
  if (pasos[0] && 'ResizeObserver' in window) new ResizeObserver(medirTexto).observe(pasos[0]);
  document.fonts?.ready.then(medirTexto);

  const esquina = new THREE.Vector3();
  function calcularEncuadre() {
    const w = tamaño.w, h = tamaño.h;
    const t = toma(0);
    cam.fov = t.fov * (1 + (1 - cam.aspect) * 0.55);
    t.pos.sub(t.mira).multiplyScalar(1.3).add(t.mira);
    cam.position.copy(t.pos);
    cam.lookAt(t.mira);
    cam.clearViewOffset();
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < 8; i++) {
      esquina.set(i & 1 ? cajaCasa.max.x : cajaCasa.min.x, i & 2 ? cajaCasa.max.y : cajaCasa.min.y, i & 4 ? cajaCasa.max.z : cajaCasa.min.z).project(cam);
      const x = (esquina.x * 0.5 + 0.5) * w, y = (-esquina.y * 0.5 + 0.5) * h;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    // la caja es más grande que la casa (esquinas al aire): se le da un poco más de lo que cabe
    const arriba = abajoTexto + 22, abajo = h - 16;
    const espacio = Math.max(120, abajo - arriba);
    const k = Math.max(0.35, Math.min(1.05, (espacio * 1.12) / (y1 - y0), (w * 1.0) / (x1 - x0)));
    const cx = w / 2 + ((x0 + x1) / 2 - w / 2) * k, cy = h / 2 + ((y0 + y1) / 2 - h / 2) * k;
    // pegada al texto si sobra espacio (no flotando a media pantalla), y un poco a la derecha (la caja tiene aire a la derecha)
    const centro = arriba + Math.min(espacio, (y1 - y0) * k * 0.95) / 2;
    encuadre = { k, dx: cx - w / 2 - 0.025 * w, dy: cy - centro };
  }

  function medir(forzar) {
    const w = lienzo.clientWidth, h = lienzo.clientHeight;
    if (!forzar && w === tamaño.w && h === tamaño.h) return;
    tamaño.w = w;
    tamaño.h = h;
    encuadre = null;
    anchoChip.length = 0;
    render.setPixelRatio(Math.max(Math.min(PISO_PR, devicePixelRatio), Math.min(devicePixelRatio, TOPE_PR) * escalaPR));
    render.setSize(w, h, false);
    // el reflejo, a baja resolución (va borroso de todas formas)
    const pr = render.getPixelRatio() * (nivel === 2 ? 0.45 : 0.35);
    espejo.getRenderTarget().setSize(Math.max(1, Math.round(w * pr)), Math.max(1, Math.round(h * pr)));
    cam.aspect = w / h;
  }

  /* ── Regulador: si el aparato no da 45 cuadros por segundo un buen rato, baja la calidad un escalón ── */
  let promedio = 16.7; // ms por cuadro (promedio que se mueve)
  let lento = 0; // segundos seguidos por debajo
  let escalon = 0;
  let cada = 1000 / 61; // no dibuja más seguido que esto (60 por segundo; 30 en el último escalón)
  const recientes = [];
  let bueno = 0; // segundos seguidos yendo bien (para recuperar la calidad)
  let subidas = 0;
  const hechos = []; // qué se bajó en cada escalón, para deshacerlo en orden
  function regular(ms, dt) {
    if (ms > 120) return; // un tirón suelto (cambio de pestaña, carga): no cuenta
    // mientras carga (sombras, texturas a la tarjeta, la camioneta y la gente) todo aparato se traba: no se juzga hasta 4 s después
    if (!casaLista || performance.now() - casaLista < 4000) return;
    recientes.push(ms);
    if (recientes.length > 60) recientes.shift();
    promedio += (ms - promedio) * 0.05;
    lento = promedio > 1000 / 45 ? lento + dt : 0;
    // si bajó por un tropiezo (la carga de alguien, un cambio de luz) y ya va parejo 6 s, vuelve a subir un escalón
    // (máximo 3 veces: si vuelve a fallar, se queda abajo y no anda subiendo y bajando)
    bueno = promedio < 1000 / 55 ? bueno + dt : 0;
    if (escalon > 0 && bueno > 6 && subidas < 3) {
      bueno = 0;
      subidas++;
      const hecho = hechos.pop();
      escalon--;
      seccion.dataset.escalon = escalon;
      if (hecho === 'pr') { escalaPR /= 0.8; medir(true); }
      else if (hecho === 'espejo') espejo.visible = true;
      else if (hecho === '30') cada = 1000 / 61;
      return;
    }
    if (lento < 1.5 || escalon >= 4) return;
    lento = 0;
    bueno = 0;
    promedio = 16.7;
    // 30 cuadros parejos = el teléfono está en bajo consumo (iOS lo topa así): se dibuja a 30 sin perder nitidez
    const a30 = recientes.filter((v) => v > 29 && v < 38).length;
    if (recientes.length >= 40 && a30 / recientes.length > 0.8) { cada = 1000 / 31; return; }
    escalon++;
    seccion.dataset.escalon = escalon;
    // Celular bueno y computadora: la calidad NO se baja nunca (lo pidió el usuario, 2026-12-21); si no da, solo se
    // dibuja a 30 cuadros parejos. En un teléfono sencillo sí se baja (si no, se trabaría del todo).
    if (nivel > 0 && cada < 20) { cada = 1000 / 31; hechos.push('30'); return; }
    if (nivel > 0) { escalon--; seccion.dataset.escalon = escalon; return; }
    const orden = ['pr', 'pr', 'espejo', '30'];
    let hecho = orden[escalon - 1];
    if (hecho === 'espejo' && !espejo.visible) hecho = cada > 20 ? 'pr' : '30';
    if (hecho === 'espejo') espejo.visible = false; // sin reflejo
    else if (hecho === '30') cada = 1000 / 31; // a 30 cuadros, parejo
    else { escalaPR *= 0.8; medir(true); } // menos resolución
    hechos.push(hecho);
  }

  /* ── Diagnóstico: blokhn.com/?diag muestra cuadros por segundo, resolución y lo que bajó el regulador ── */
  const diag = /[?&]diag\b/.test(location.search) ? document.createElement('pre') : null;
  if (diag) {
    diag.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99;margin:0;padding:8px 10px;border-radius:10px;background:rgba(0,0,0,.78);color:#2ed901;font:11px/1.35 ui-monospace,monospace;pointer-events:none;white-space:pre';
    document.body.append(diag);
  }
  let diagT = 0;
  function pintarDiag() {
    if (!diag || performance.now() - diagT < 250) return;
    diagT = performance.now();
    const b = render.getDrawingBufferSize(new THREE.Vector2());
    diag.textContent = `fps ${(1000 / promedio).toFixed(0)}  nivel ${nivel}  dpr ${devicePixelRatio}\npr ${render.getPixelRatio().toFixed(2)}  (${b.x}×${b.y})\nescalón ${escalon}  ${hechos.join(' › ') || '—'}  subidas ${subidas}\nreflejo ${espejo.visible ? 'sí' : 'no'}  tope ${cada > 20 ? 30 : 60}\ngpu ${gpu.slice(0, 40)}`;
  }

  /* ── Bucle (solo mientras la sección está a la vista) ── */
  let visible = false;
  let pedido = false;
  let ultimo = performance.now();
  let reloj = 0;
  let perdido = false; // el WebGL se perdió: ya no se dibuja
  function pedir() {
    if (!pedido && visible && !perdido) {
      pedido = true;
      requestAnimationFrame(cuadro);
    }
  }

  function cuadro(ahora) {
    pedido = false;
    if (ahora - ultimo < cada - 1) { pedir(); return; } // pantallas de 120 Hz: se dibuja a 60
    const ms = ahora - ultimo;
    const dt = Math.min(0.05, ms / 1000);
    ultimo = ahora;
    regular(ms, dt);
    reloj += dt;
    medir();
    avance += (meta - avance) * (quieto ? 1 : 1 - Math.exp(-dt * 5));
    if (Math.abs(meta - avance) < 1e-4) avance = meta;
    const p = avance;

    // Cámara de la página; en el arranque gira despacio alrededor de la casa (no con «reducir movimiento»)
    const t = toma(p);
    if (!quieto) {
      const giro = Math.sin(reloj * 0.25) * 0.12 * (1 - entre(0.08, 0.2, p)) + Math.sin(reloj * 0.4) * 0.015;
      t.pos.sub(t.mira).applyAxisAngle(new THREE.Vector3(0, 1, 0), giro).add(t.mira);
    }
    // En pantallas verticales: más apertura y la cámara más lejos, para que quepa la casa
    const movil = cam.aspect < 1;
    cam.fov = t.fov * (movil ? 1 + (1 - cam.aspect) * 0.55 : 1);
    let inicio = 0;
    if (movil) {
      inicio = opacidadTramo(0, p);
      if (!encuadre && cajaCasa) calcularEncuadre();
      // al arrancar, la casa se acerca o se aleja para caber debajo del texto
      const zoom = encuadre ? 1 + (1 / encuadre.k - 1) * inicio : 1;
      t.pos.sub(t.mira).multiplyScalar(1.3 * zoom).add(t.mira);
    }
    // La casa se corre para no quedar debajo del texto: a la derecha en pantallas anchas (texto a la izquierda);
    // en el celular, abajo del título al empezar y arriba de la tarjeta en los pasos
    let corrX = 0;
    let corrY = 0;
    if (cam.aspect > 1.15) corrX = -0.23 * tamaño.w;
    if (movil) {
      const ini = encuadre || { dx: 0, dy: -0.12 * tamaño.h };
      corrY = ini.dy * inicio + 0.13 * (1 - inicio) * tamaño.h;
      corrX = ini.dx * inicio;
    }
    if (corrX || corrY) cam.setViewOffset(tamaño.w, tamaño.h, corrX, corrY, tamaño.w, tamaño.h);
    else cam.clearViewOffset();
    cam.position.copy(t.pos);
    cam.lookAt(t.mira);
    cam.updateProjectionMatrix();

    // Noche: baja la luz, sube la luna azul y la luz de la esquina alta
    const n = Math.min(entre(NOCHE[0], NOCHE[1], p), 1 - entre(NOCHE[2], NOCHE[3], p));
    render.toneMappingExposure = 0.9 - n * 0.45;
    sol.intensity = 3.1 * (1 - n * 0.95);
    cielo.intensity = 0.42 * (1 - n * 0.7);
    cielo.color.setRGB(0.87 - n * 0.5, 0.91 - n * 0.4, 1);
    luna.intensity = n * 1.2;
    luzNoche.intensity = n * 9;
    escena.environmentIntensity = 0.32 * (1 - n * 0.7);
    fijo.style.setProperty('--noche', n.toFixed(3));

    // Cada cámara se enciende en su tramo; al final, las tres
    const encendida = (i) => Math.max(opacidadTramo(i + 1, p), opacidadTramo(4, p) * 0.85);
    camaras.forEach((c, i) => {
      c.fuerza += (encendida(i) - c.fuerza) * Math.min(1, dt * 6);
      c.cono.material.uniforms.uFuerza.value = c.fuerza * (1 + n * 0.6);
      c.cono.material.uniforms.uT.value = reloj + i * 0.4;
      c.halo.intensity = c.fuerza * 0.06;
    });

    moverActores(p, dt);

    // Textos, chips y puntos
    pasos.forEach((el, i) => {
      const o = opacidadTramo(i, p);
      el.style.setProperty('--o', o.toFixed(3));
      el.style.setProperty('--y', `${((1 - o) * 18).toFixed(1)}px`);
      el.style.visibility = o < 0.002 ? 'hidden' : ''; // lo escondido no cuesta (su vidrio no se recalcula)
      el.toggleAttribute('data-activo', o > 0.5);
    });
    chips.forEach((el, i) => {
      const o = opacidadTramo(i + 1, p);
      el.style.visibility = o < 0.002 ? 'hidden' : '';
      if (o < 0.002) return;
      // el aviso va sobre quien lo provoca (si ya cargó); si no, en su punto de la casa
      proy.copy(anclaActor[['carro', 'carlos', 'extrano'][i]] || ANCLAS_CHIP[i]).project(cam);
      el.style.setProperty('--o', o.toFixed(3));
      // Que no se salga por la orilla (el ancho se mide una vez)
      if (!anchoChip[i]) anchoChip[i] = el.offsetWidth;
      const medio = anchoChip[i] / 2 + 10;
      const x = Math.min(tamaño.w - medio, Math.max(medio, (proy.x * 0.5 + 0.5) * tamaño.w));
      el.style.transform = `translate(${x.toFixed(1)}px, ${((-proy.y * 0.5 + 0.5) * tamaño.h).toFixed(1)}px) translate(-50%, -120%)`;
    });
    const actual = TRAMOS.reduce((m, _, i) => (opacidadTramo(i, p) > opacidadTramo(m, p) ? i : m), 0);
    puntos.forEach((el, i) => el.classList.toggle('activo', i === actual));

    render.render(escena, cam);
    pintarDiag();
    // Sigue mientras haya algo moviéndose (el suavizado, el giro, los conos que barren)
    pedir();
  }

  // Los puntos llevan a su tramo
  puntos.forEach((el, i) => {
    el.addEventListener('click', () => {
      const r = seccion.getBoundingClientRect();
      const recorrido = r.height - innerHeight;
      const [a, b] = TRAMOS[i];
      scrollTo({ top: scrollY + r.top + recorrido * (i === 0 ? 0 : (a + b) / 2), behavior: quieto ? 'auto' : 'smooth' });
    });
  });

  // Si el teléfono se queda sin memoria y bota el WebGL, la sección vuelve a la lista de pasos (nunca un hueco negro)
  lienzo.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    perdido = true;
    seccion.classList.remove('con-3d');
  });
  lienzo.addEventListener('webglcontextrestored', () => {
    perdido = false;
    seccion.classList.add('con-3d');
    render.shadowMap.needsUpdate = true;
    medir(true);
    pedir();
  });

  addEventListener('scroll', () => { leerScroll(); pedir(); }, { passive: true });
  addEventListener('resize', () => { leerScroll(); pedir(); });

  // Se carga la casa al acercarse (no frena la entrada a la página) y se dibuja solo a la vista
  let cargada = false;
  new IntersectionObserver(
    ([e]) => {
      visible = e.isIntersecting;
      if (visible && !cargada) {
        cargada = true;
        cargarCasa();
      }
      if (visible) {
        ultimo = performance.now();
        leerScroll();
        pedir();
      }
    },
    { rootMargin: '600px 0px' }
  ).observe(seccion);
}
