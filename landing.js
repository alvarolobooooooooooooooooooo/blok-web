/*
  BloK · landing — el movimiento de la página.
  Sin este archivo la página se ve completa (todo lo que aparece al bajar solo
  se esconde si hay JavaScript: ver «.js .revela» en estilos.css).
  Con «reducir movimiento» no se anima nada.
*/
(() => {
  // Número de WhatsApp para «Quiero BloK», con código de país y sin «+» (por ejemplo '50499998888').
  // Vacío = los botones bajan al cierre de la página o a «Cómo funciona».
  const WHATSAPP = '';
  const MENSAJE = 'Hola, quiero información de las cámaras BloK.';
  // La app (con cuentas): el código QR de «¿Ya tienes BloK?» la abre en el celular
  const APP = 'https://blok-seguridad.firebaseapp.com/';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const SALE = 'cubic-bezier(.16, 1, .3, 1)';

  // Llama a «hacer» la primera vez que el elemento entra en pantalla
  function alVer(el, hacer, opciones = {}) {
    const io = new IntersectionObserver((entradas) => {
      for (const e of entradas) {
        if (e.isIntersecting) { io.unobserve(e.target); hacer(e.target); }
      }
    }, { threshold: 0.15, rootMargin: '0px 0px -6% 0px', ...opciones });
    io.observe(el);
  }

  /* ── «Quiero BloK» (y «Quiero este plan»: el mensaje ya dice cuál) ── */
  if (WHATSAPP) {
    for (const a of $$('[data-pedir]')) {
      const texto = a.dataset.plan ? `Hola, me interesa el plan de ${a.dataset.plan} de BloK.` : MENSAJE;
      a.href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(texto)}`;
      a.target = '_blank';
      a.rel = 'noopener';
    }
  }

  /* ── Código QR de la app (en computadoras, para abrirla en el celular) ── */
  if (window.qrcode && $('#qr-codigo')) {
    const q = window.qrcode(0, 'M');
    q.addData(APP);
    q.make();
    $('#qr-codigo').innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true, alt: 'Código QR para abrir BloK en el celular' });
    $('#qr').classList.add('listo');
  }

  /* ── Lo que aparece al bajar ── */
  for (const el of $$('.revela')) alVer(el, (x) => x.classList.add('visto'));

  /* ── Los dos videos: el del banner y el de «Cómo funciona» ──
     Los dos funcionan igual (usuario, 2026-12-15): arrancan solos cuando se ven, CON sonido; si el navegador no deja
     sonar sin un toque antes (el iPhone nunca deja), arrancan en silencio y el sonido se prende con el siguiente toque en
     cualquier parte de la página, desde el principio. Solo corre UNO a la vez: en cuanto uno empieza, el otro se para en
     ese mismo momento («si no, es un relajo»). «Quitar el sonido» en cualquiera se respeta: ya no se prende solo. Al
     terminar con sonido sigue en bucle sin sonido. Sin sonido, solo corre mientras se ve (ahorra datos y batería).
     Con «reducir movimiento» no arrancan solos: el botón dice «Ver el video». */
  const video = $('#video-blok');        // (el 3D del banner lo usa más abajo)
  const videos = [['#video-blok', '#escuchar'], ['#video-funciona', '#escuchar-2']]
    .map(([v, b]) => ({ v: $(v), b: $(b), empezo: false, bloqueado: false, visible: false })).filter((x) => x.v && x.b);
  if (videos.length) {
    let sinVoz = false;                  // el visitante quitó el sonido con un botón: ya no se le prende solo
    let activo = videos[0];              // el que está a la vista: el único que corre
    const pintar = (x) => {
      const conVoz = !x.v.muted && !x.v.paused;
      x.b.setAttribute('aria-pressed', String(conVoz));
      $('.escuchar-texto', x.b).textContent = conVoz ? 'Quitar el sonido' : (quieto && x.v.paused ? 'Ver el video' : x.bloqueado ? 'Toca para escuchar' : 'Escuchar');
      x.b.classList.toggle('llamando', x.bloqueado && !conVoz);
      $('use', x.b).setAttribute('href', conVoz ? '#i-silencio' : '#i-sonido');
    };
    const pintarTodos = () => videos.forEach(pintar);
    const pararOtros = (x) => videos.forEach((o) => { if (o !== x && !o.v.paused) o.v.pause(); });
    // en silencio y en bucle; si ya había terminado, vuelve al principio (nunca se queda en el último cuadro), y solo
    // corre si es el activo Y está a la vista (si terminó mientras el visitante leía más abajo, espera quieto)
    const enSilencio = (x) => {
      x.v.muted = true;
      x.v.loop = true;
      if (x.v.ended || (x.v.duration && x.v.currentTime >= x.v.duration - 0.05)) x.v.currentTime = 0;
      const seVe = x.visible || (x === videos[0] && window.scrollY < 40);   // el banner al abrir cuenta como visible (celular corto)
      if (!quieto && x === activo && seVe) x.v.play().catch(() => {});
      else if (!x.v.paused) x.v.pause();
      pintarTodos();
    };
    // Con sonido, desde el principio. Si el navegador no lo deja, sigue en silencio y espera un toque en la página
    const conSonido = (x, desdeInicio = true) => {
      activo = x;
      pararOtros(x);
      if (desdeInicio) x.v.currentTime = 0;
      x.v.muted = false;
      x.v.loop = false;
      return x.v.play().then(() => { x.bloqueado = false; pintarTodos(); }).catch(() => { x.bloqueado = true; enSilencio(x); });
    };
    // Al quedar a la vista: la primera vez arranca desde el principio (con sonido si se puede); después sigue donde iba
    const empezar = (x) => {
      activo = x;
      pararOtros(x);
      if (!x.empezo) {
        x.empezo = true;
        if (sinVoz) enSilencio(x); else conSonido(x);
      } else x.v.play().catch(() => {});
    };
    videos.forEach((x) => {
      x.v.removeAttribute('controls');   // sin JavaScript se quedan los controles del navegador
      x.b.hidden = false;
      x.b.addEventListener('click', () => {
        if (x.v.muted || x.v.paused) { sinVoz = false; x.empezo = true; conSonido(x); }
        else { sinVoz = true; x.v.muted = true; x.v.loop = true; if (quieto) x.v.pause(); }
        pintarTodos();
      });
      x.v.addEventListener('click', () => x.b.click());
      x.v.addEventListener('ended', () => enSilencio(x));
      // en cuanto uno empieza a correr, el otro se para
      x.v.addEventListener('play', () => { activo = x; pararOtros(x); });
      ['play', 'pause', 'volumechange'].forEach((ev) => x.v.addEventListener(ev, pintarTodos));
    });
    // Un toque en cualquier parte de la página prende el sonido del que está corriendo (si el navegador lo había callado)
    const alTocar = (e) => {
      const x = activo;
      if (sinVoz || quieto || !x.bloqueado) return;
      if (videos.some((o) => o.b.contains(e.target) || e.target === o.v)) return;   // el botón y el video hacen lo suyo
      x.bloqueado = false;
      conSonido(x);
    };
    ['touchend', 'click', 'keydown'].forEach((ev) => document.addEventListener(ev, alTocar, { capture: true, passive: true }));
    if (!quieto) {
      // el del banner arranca cuando su pantalla YA SE ENCENDIÓ (la entrada de estilos.css: el video aparece a los
      // --retraso + .55 s), así el gancho empieza a la vista; si el visitante bajó antes, arranca cuando vuelva
      const escenaRevela = $('#escena.revela');
      const ENCENDIDO = escenaRevela ? (parseFloat(getComputedStyle(escenaRevela).getPropertyValue('--retraso')) || 0) * 1000 + 550 : 0;
      let bannerListo = ENCENDIDO === 0, bannerVisible = true;
      const arrancarBanner = () => { bannerListo = true; if (bannerVisible || window.scrollY < 40) empezar(videos[0]); };   // como antes: al abrir arranca aunque en un celular corto quede medio abajo
      if (bannerListo) arrancarBanner(); else setTimeout(arrancarBanner, ENCENDIDO);
      new IntersectionObserver((entradas) => {
        entradas.forEach((e) => {
          const x = videos.find((o) => o.v === e.target);
          bannerVisible = x.visible = e.intersectionRatio >= 0.5;
          if (!bannerListo) return;
          if (e.intersectionRatio >= 0.5) { if (x !== activo || x.v.paused) empezar(x); }
          else if (!e.isIntersecting && x.v.muted) x.v.pause();
        });
      }, { threshold: [0, 0.5] }).observe(videos[0].v);
      if (videos[1]) new IntersectionObserver((entradas) => {
        entradas.forEach((e) => {
          const x = videos[1];
          x.visible = e.intersectionRatio >= 0.5;
          if (e.intersectionRatio >= 0.5) { if (x !== activo || x.v.paused) empezar(x); }
          else if (!e.isIntersecting && x.v.muted) x.v.pause();
        });
      }, { threshold: [0, 0.5] }).observe(videos[1].v);
    }
    pintarTodos();
  }

  if (quieto) return;  // de aquí para abajo, solo movimiento

  /* ── Titulares que se escriben letra por letra ── */
  function partir(h) {
    const letras = [];
    const dentro = document.createElement('span');
    dentro.setAttribute('aria-hidden', 'true');
    const copiar = (origen, destino) => {
      for (const n of [...origen.childNodes]) {
        if (n.nodeType === Node.TEXT_NODE) {
          for (const trozo of n.textContent.split(/(\s+)/)) {
            if (!trozo) continue;
            if (/^\s+$/.test(trozo)) { destino.append(' '); continue; }
            const palabra = document.createElement('span');
            palabra.className = 'palabra';
            for (const c of trozo) {
              const l = document.createElement('span');
              l.className = 'letra';
              l.textContent = c;
              l.style.opacity = '0';
              palabra.append(l);
              letras.push(l);
            }
            destino.append(palabra);
          }
        } else if (n.nodeType === Node.ELEMENT_NODE) {
          const copia = n.cloneNode(false);
          destino.append(copia);
          copiar(n, copia);
        }
      }
    };
    h.setAttribute('aria-label', h.textContent.replace(/\s+/g, ' ').trim());
    copiar(h, dentro);
    h.replaceChildren(dentro);
    return letras;
  }

  for (const h of $$('[data-escribe]')) {
    const letras = partir(h);
    const paso = Math.min(24, 900 / letras.length);
    alVer(h, () => {
      letras.forEach((l, i) => {
        const a = l.animate([
          { opacity: 0, transform: 'translateY(.35em)', filter: 'blur(8px)' },
          { opacity: 1, transform: 'none', filter: 'blur(0)' },
        ], { duration: 700, delay: i * paso, easing: SALE, fill: 'both' });
        a.onfinish = () => { l.style.opacity = ''; a.cancel(); };
      });
    });
  }

  /* ── Cifras que cuentan hasta su número ── */
  // Con coma de miles, como se escriben los lempiras en Honduras: 41,000
  const cifra = (n) => n.toLocaleString('en-US');
  for (const el of $$('[data-cuenta]')) {
    const fin = Number(el.dataset.cuenta);
    el.textContent = '0';
    alVer(el, () => {
      const inicio = performance.now();
      const dura = fin >= 1000 ? 1800 : 1400;
      const cuadro = (t) => {
        const x = Math.min(1, (t - inicio) / dura);
        el.textContent = cifra(Math.round(fin * (1 - Math.pow(2, -10 * x))));
        if (x < 1) requestAnimationFrame(cuadro);
        else el.textContent = cifra(fin);
      };
      requestAnimationFrame(cuadro);
    });
  }

  /* ── Íconos que se dibujan solos ── */
  function dibujar(formas, { duracion = 1100, escalon = 110, retraso = 0 } = {}) {
    formas.forEach((f, i) => {
      f.setAttribute('pathLength', '1');
      f.style.strokeDasharray = '1 2';
      f.style.strokeDashoffset = '1';
      const a = f.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }],
        { duration: duracion, delay: retraso + i * escalon, easing: SALE, fill: 'forwards' });
      a.onfinish = () => { f.style.strokeDasharray = ''; f.style.strokeDashoffset = ''; a.cancel(); };
    });
  }
  const FORMAS = 'path, line, circle, rect, ellipse, polyline';
  for (const caja of $$('[data-dibuja]')) {
    const formas = $$(FORMAS, caja);
    formas.forEach((f) => { f.setAttribute('pathLength', '1'); f.style.strokeDasharray = '1 2'; f.style.strokeDashoffset = '1'; });
    alVer(caja, () => {
      dibujar(formas, { retraso: 250 });
      // ya dibujado, el ícono queda vivo: se borra y se vuelve a dibujar en bucle (estilos.css: .dibujo.vivo)
      setTimeout(() => caja.classList.add('vivo'), 250 + 1100 + formas.length * 110 + 150);
    });
  }

  /* ── Qué trae: cámara → BloK → celular se dibujan, y un pulso lleva el aviso ── */
  const kit = $('[data-dibuja-kit]');
  if (kit) {
    const piezas = $$('.pieza *', kit).filter((f) => f.matches(FORMAS));
    const cables = $$('.cable', kit);
    const textos = $$('text', kit);
    const pulsos = $$('.pulso', kit);
    piezas.forEach((f) => { f.setAttribute('pathLength', '1'); f.style.strokeDasharray = '1 2'; f.style.strokeDashoffset = '1'; });
    textos.forEach((t) => { t.style.opacity = '0'; });
    cables.forEach((c) => { c.style.opacity = '0'; });
    pulsos.forEach((p) => { p.style.opacity = '0'; });
    alVer(kit, () => {
      dibujar(piezas, { duracion: 1400, escalon: 40 });
      cables.forEach((c) => {
        const a = c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, delay: 700, fill: 'forwards' });
        a.onfinish = () => { c.style.opacity = ''; a.cancel(); };
      });
      textos.forEach((t, i) => {
        const a = t.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }],
          { duration: 700, delay: 900 + i * 60, easing: SALE, fill: 'forwards' });
        a.onfinish = () => { t.style.opacity = ''; a.cancel(); };
      });
      // Cámara → BloK, después BloK → celular, y otra vez
      setTimeout(() => {
        pulsos.forEach((p, i) => {
          p.style.opacity = '';
          const largo = p.getTotalLength();
          const desde = i === 0 ? 0 : 0.5;
          p.animate([
            { strokeDashoffset: '26px', offset: 0 },
            { strokeDashoffset: '26px', offset: desde },
            { strokeDashoffset: `${-largo}px`, offset: desde + 0.42 },
            { strokeDashoffset: `${-largo}px`, offset: 1 },
          ], { duration: 2600, iterations: Infinity, easing: 'linear' });
        });
      }, 1800);
    }, { threshold: 0.3 });
  }

  /* ── Perro · Carro · Persona: el selector se pasea y dice qué hace BloK con cada uno; termina en «Persona» ── */
  const selector = $('#selector');
  const nota = $('#selector-nota');
  if (selector) {
    const opciones = $$('span', selector);
    const QUE_HACE = ['Perro: no suena', 'Carro: no suena', 'Persona: avisa'];
    alVer(selector, async () => {
      for (const n of [0, 1, 2]) {
        await espera(n === 0 ? 300 : 1100);
        opciones.forEach((o, i) => o.classList.toggle('elegido', i === n));
        if (nota) {
          nota.classList.add('cambia');
          await espera(180);
          nota.textContent = QUE_HACE[n];
          nota.classList.remove('cambia');
        }
      }
    }, { threshold: 0.6 });
  }

  /* ── La app: el teléfono se queda y la pantalla cambia al bajar ── */
  const fija = $('#pantalla-recorrido');
  if (fija) {
    const imagenes = $$('img', fija);
    const io = new IntersectionObserver((entradas) => {
      for (const e of entradas) {
        if (!e.isIntersecting) continue;
        imagenes.forEach((img) => img.classList.toggle('activa', img.dataset.p === e.target.dataset.p));
      }
    }, { rootMargin: '-45% 0px -45% 0px' });
    $$('.momento').forEach((m) => io.observe(m));
  }

  /* ── El héroe: la pantalla del video en 3D ──
     inclinada al cargar, se endereza al bajar; en computadora sigue un poco al mouse; con la voz se pone derecha. */
  const escena = $('#escena');
  const pantallaVideo = $('#video-heroe');
  if (escena && pantallaVideo) {
    let enPantalla = true;
    new IntersectionObserver(([e]) => { enPantalla = e.isIntersecting; }).observe(escena);
    const ancho = matchMedia('(min-width: 980px)');
    const conMouse = matchMedia('(hover: hover) and (pointer: fine)');
    const limitar = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v));
    let mx = 0, my = 0;
    let gx = 6, gy = -16, gz = 1;  // giro actual, en grados
    const heroe = escena.closest('.heroe') || escena;
    heroe.addEventListener('pointermove', (e) => {
      if (!conMouse.matches) return;
      const r = escena.getBoundingClientRect();
      mx = limitar((e.clientX - (r.left + r.width / 2)) / (r.width / 2));
      my = limitar((e.clientY - (r.top + r.height / 2)) / (r.height / 2));
    });
    heroe.addEventListener('pointerleave', () => { mx = 0; my = 0; });
    const girar = () => {
      if (enPantalla && !document.hidden) {
        const r = escena.getBoundingClientRect();
        const d = (r.top + r.height / 2 - innerHeight / 2) / innerHeight;  // + = más abajo del centro
        // computadora: derecha cuando ya bajaste un poco; celular: derecha al llegar al centro; con voz: derecha
        let p = ancho.matches ? limitar(-d / 0.35, 0, 1) : limitar(1 - d / 0.5, 0, 1);
        const conVoz = video && !video.muted && !video.paused;
        if (conVoz) p = 1;
        const [ix, iy, iz] = ancho.matches ? [6, -16, 1] : [4, -9, 0];
        const m = conVoz ? 0.4 : 1;  // con voz casi no se mueve con el mouse
        const ox = ix * (1 - p) - my * 4 * m;
        const oy = iy * (1 - p) + mx * 6 * m;
        const oz = iz * (1 - p);
        gx += (ox - gx) * 0.08;
        gy += (oy - gy) * 0.08;
        gz += (oz - gz) * 0.08;
        pantallaVideo.style.transform = `rotateX(${gx.toFixed(2)}deg) rotateY(${gy.toFixed(2)}deg) rotateZ(${gz.toFixed(2)}deg)`;
      }
      requestAnimationFrame(girar);
    };
    requestAnimationFrame(girar);
  }

  /* ── En computadora, la barra espaciadora baja de sección en sección, SUAVE (usuario, 2026-12-17: «si aprieto espacio
     para ir bajando no baja precisamente a cada sección» · «que baje smooth, no que baje de un solo»).
     El navegador baja «una pantalla menos 40 px» y las secciones no miden eso. Aquí cada espacio (o Av Pág) va a la
     siguiente parada: el inicio de cada sección queda justo debajo de la barra de arriba, y los bloques grandes de
     adentro (el video, cada paso de la app —centrado, para que cambie el teléfono—, las filas de tarjetas, los planes,
     las preguntas) también son paradas. Nunca se salta algo que no se vio: si no hay parada a menos de una pantalla,
     baja una pantalla. Mayús + espacio (o Re Pág) sube igual. En un botón, enlace, video o pregunta, el espacio hace
     lo de siempre. Solo en compu con teclado y mouse; en celular no cambia nada. Con «reducir movimiento», salta. */
  {
    const enCompu = matchMedia('(min-width: 980px) and (hover: hover) and (pointer: fine)');
    const quieto = matchMedia('(prefers-reduced-motion: reduce)');
    const INICIOS = '.datos, .seccion > .envoltura > .antetitulo, .prueba, .cierre h2';
    const PARADAS = INICIOS + ', .video-funciona, .momento, .rejilla > *, .kit-plano, .kit-lista, .comparar, .planes, .planes-todos, .preguntas > details';
    const raiz = document.documentElement;
    // posición en la página sin transformaciones (lo que entra con «revela» puede estar corrido mientras aparece)
    const yDe = (el) => { let y = 0; for (let n = el; n; n = n.offsetParent) y += n.offsetTop; return y; };
    const paradas = () => {
      const H = innerHeight, max = raiz.scrollHeight - H;
      const cab = document.querySelector('.cabecera');
      const arriba = (cab ? cab.getBoundingClientRect().bottom : 0) + 28;   // lo que entra queda 28 px debajo de la barra
      const lista = [{ y: 0, inicio: true }];
      for (const el of document.querySelectorAll(PARADAS)) {
        if (!el.offsetParent) continue;                                     // escondido (p. ej. solo en celular)
        const y = el.matches('.momento') ? yDe(el) + el.offsetHeight / 2 - H / 2 : yDe(el) - arriba;
        lista.push({ y: Math.round(Math.max(0, Math.min(max, y))), inicio: el.matches(INICIOS), paso: el.matches('.momento') });
      }
      lista.sort((a, b) => a.y - b.y);
      const unicas = [];                                                    // dos tarjetas de la misma fila = una parada
      for (const p of lista) {
        const u = unicas[unicas.length - 1];
        if (u && p.y - u.y < 6) u.inicio = u.inicio || p.inicio; else unicas.push({ ...p });
      }
      return { lista: unicas, H, max, arriba };
    };
    const siguiente = (y0, dir) => {
      const { lista, H, max, arriba } = paradas();
      // lo más lejos que se puede ir sin saltarse nada (los pasos de la app tienen aire arriba y abajo: un poco más);
      // y nada de pasitos: lo que no es inicio de sección queda al menos a un tercio de pantalla
      const alcance = (p) => H - 16 + (p.paso ? 120 : 0), minimo = H * 0.3;
      if (dir > 0) {
        const cerca = lista.filter((p) => p.y > y0 + 8 && p.y <= y0 + alcance(p) && (p.inicio || p.y >= y0 + minimo));
        const inicio = cerca.find((p) => p.inicio);                         // nunca pasar de largo el inicio de una sección
        if (inicio) return inicio.y;
        if (cerca.length) return cerca[cerca.length - 1].y;
        return Math.min(max, y0 + H - arriba - 40);
      }
      const cerca = lista.filter((p) => p.y < y0 - 8 && p.y >= y0 - alcance(p) && (p.inicio || p.y <= y0 - minimo));
      const inicios = cerca.filter((p) => p.inicio);
      if (inicios.length) return inicios[inicios.length - 1].y;
      if (cerca.length) return cerca[0].y;
      return Math.max(0, y0 - (H - arriba - 40));
    };
    // el movimiento: arranca despacio, va rápido y frena al llegar (≈ 0.6–0.9 s según la distancia)
    const entraSale = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const sale = (t) => 1 - Math.pow(1 - t, 3);                             // si ya iba bajando, sigue sin frenar antes
    let viaje = null;
    const parar = () => { if (viaje) { cancelAnimationFrame(viaje.raf); viaje = null; raiz.style.scrollBehavior = ''; } };
    const ir = (destino) => {
      const seguia = !!viaje;
      parar();
      const desde = scrollY, d = destino - desde;
      if (Math.abs(d) < 2) return;
      if (quieto.matches) { raiz.style.scrollBehavior = 'auto'; scrollTo(0, destino); raiz.style.scrollBehavior = ''; return; }
      const dur = Math.min(900, 560 + Math.abs(d) * 0.2), t0 = performance.now(), curva = seguia ? sale : entraSale;
      raiz.style.scrollBehavior = 'auto';                                   // el «scroll-behavior: smooth» de la página no debe sumarse
      viaje = { destino };
      const paso = (ahora) => {
        const k = Math.min(1, (ahora - t0) / dur);
        scrollTo(0, desde + d * curva(k));                                  // sin «behavior»: Safari viejo no conoce «instant»
        if (k < 1) viaje.raf = requestAnimationFrame(paso); else parar();
      };
      viaje.raf = requestAnimationFrame(paso);
    };
    ['wheel', 'touchstart', 'mousedown'].forEach((ev) => addEventListener(ev, parar, { passive: true }));
    document.addEventListener('keydown', (e) => {
      if (!enCompu.matches || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      const esEspacio = e.key === ' ' || e.code === 'Space';
      const dir = (esEspacio && !e.shiftKey) || e.key === 'PageDown' ? 1 : (esEspacio && e.shiftKey) || e.key === 'PageUp' ? -1 : 0;
      if (!dir) return;
      const t = e.target;
      if (t && t.closest && t.closest('input, textarea, select, button, a, video, audio, summary, details, [contenteditable], [role="button"], [tabindex]:not([tabindex="-1"])')) return;
      e.preventDefault();
      ir(siguiente(viaje ? viaje.destino : scrollY, dir));                  // apretar varias veces encadena las paradas
    });
  }
})();
