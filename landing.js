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
      conSonido(x, !x.sigueAhi);          // si se calló al volver a la página, el sonido vuelve donde iba
      x.sigueAhi = false;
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

      /* Que nunca se queden en pausa (usuario, 2026-12-17: «si me salgo y me vuelvo a meter, el video está como en pausa…
         lo que importa es que si tiene que estar corriendo, esté corriendo»). Safari y el iPhone pausan los videos al
         cambiar de pestaña o de app y no los vuelven a arrancar; también los puede parar el sistema (una llamada, otra app
         con sonido, el ahorro de batería) o un corte de internet. Al volver a la página y cada 1.5 s se revisa: si el que
         debe correr está quieto, sigue; si se trabó (no avanza en 4.5 s), se le da un empujón. Si al volver el navegador no
         deja el sonido sin un toque, sigue en silencio desde donde iba y el próximo toque le devuelve el sonido ahí mismo. */
      const debeCorrer = (x) => x.empezo && x === activo && document.visibilityState === 'visible' &&
        (x.visible || (x === videos[0] && window.scrollY < 40) || !x.v.muted);   // con sonido sigue aunque se baje (como siempre)
      const seguir = (x) => {
        if (!debeCorrer(x)) { x.trabado = 0; return; }
        if (x.v.paused) {
          x.trabado = 0;
          x.v.play().catch(() => {
            if (x.v.muted) return;
            x.v.muted = true; x.bloqueado = true; x.sigueAhi = true;
            x.v.play().catch(() => {});
            pintarTodos();
          });
          return;
        }
        // corriendo pero sin avanzar: tres revisiones seguidas (4.5 s) en el mismo cuadro = trabado
        if (x.v.currentTime === x.ultimo && !x.v.ended) {
          if (++x.trabado >= 3) { x.trabado = 0; x.v.currentTime = x.v.currentTime + 0.01; x.v.play().catch(() => {}); }
        } else x.trabado = 0;
        x.ultimo = x.v.currentTime;
      };
      const revisar = () => videos.forEach(seguir);
      document.addEventListener('visibilitychange', revisar);
      addEventListener('pageshow', revisar);
      addEventListener('focus', revisar);
      setInterval(revisar, 1500);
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

  // un color que avanza letra por letra (data-degradado="desde hasta"): llega al segundo color en los primeros 3/4 de las letras
  const rgb = (hex) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16));
  function degradar(el) {
    const [a, z] = el.dataset.degradado.split(/\s+/).map(rgb);
    const ls = [...el.querySelectorAll('.letra')];
    ls.forEach((l, i) => {
      const t = Math.min(1, i / Math.max(1, (ls.length - 1) * .75)), e = 1 - (1 - t) ** 2;
      l.style.color = `rgb(${a.map((v, k) => Math.round(v + (z[k] - v) * e)).join(',')})`;
    });
  }

  for (const h of $$('[data-escribe]')) {
    const letras = partir(h);
    for (const el of h.querySelectorAll('[data-degradado]')) degradar(el);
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
        if (el.closest('.vidrio-cabecera')) continue;                       // la copia del vidrio de la barra no cuenta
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

/* ── «El aviso te llega aunque el celular esté guardado»: la pantalla bloqueada de noche con los avisos de vidrio líquido ──
   El fondo (luz verde, fecha y reloj) se pinta en un canvas, y el vidrio de cada aviso se «hornea» desde ese mismo fondo:
   la orilla toma la imagen de más adentro (se dobla, nítida) y el centro sale esmerilado. Como lo que hay detrás lo dibujamos
   nosotros, no hace falta el filtro SVG de backdrop-filter (que solo tiene Chrome): se ve igual en Safari, iPhone, Chrome y Edge.
   El trabajo va en pedacitos de ~10 ms (la página nunca se traba). Sin JavaScript, o mientras se pinta, queda el mismo fondo
   en CSS, la hora en texto y los avisos esmerilados con backdrop-filter. */
(() => {
  const caja = document.querySelector('.bloqueo');
  const lienzo = caja && caja.querySelector('.bloqueo-lienzo');
  if (!lienzo || !lienzo.getContext || !window.Promise) return;
  const textos = [...caja.querySelectorAll('.bloqueo-fecha, .bloqueo-hora')];
  const avisos = [...caja.querySelectorAll('.aviso')];
  const fecha = caja.querySelector('.bloqueo-fecha');
  try {   // la fecha de hoy, como la pone el iPhone
    if (fecha && fecha.firstChild) fecha.firstChild.nodeValue = new Date().toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
  } catch (e) { /* se queda la del HTML */ }

  const VIDRIO = { radio: 24, bisel: 18, fuerza: 10, esmerilado: 14 };  // px de CSS; fuerza ≤ bisel/1.8 para que la orilla no se pliegue
  // las luces de la noche: [x, y (fracción del ancho/alto), radio x, radio y (fracción del ancho/alto), color, fuerza, curva]
  const LUCES = [
    [0.50, 0.98, 0.95, 0.62, [46, 217, 1], 0.30, 2.0],
    [0.02, 0.58, 0.60, 0.42, [10, 150, 80], 0.20, 2.4],
    [0.98, 0.66, 0.50, 0.38, [46, 217, 1], 0.12, 2.4],
  ];
  const campana = (t, p) => (t >= 1 ? 0 : Math.pow(1 - t * t, p));
  const suave = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

  // pedacitos: cede el turno al navegador cada ~10 ms
  let reloj = 0;
  const ceder = () => new Promise((r) => setTimeout(r, 0));
  const quizas = async () => { if (performance.now() - reloj > 10) { await ceder(); reloj = performance.now(); } };

  // desenfoque gaussiano aproximado con tres cajas (separable), sobre un canal en Float32
  const radiosCaja = (s) => {
    let wl = Math.floor(Math.sqrt(12 * s * s / 3 + 1)); if (wl % 2 === 0) wl--;
    const m = Math.round((12 * s * s - 3 * wl * wl - 12 * wl - 9) / (-4 * wl - 4));
    return [0, 1, 2].map((i) => ((i < m ? wl : wl + 2) - 1) / 2);
  };
  const pasada = (src, dst, w, h, r, horizontal) => {
    const n = 2 * r + 1, largo = horizontal ? w : h, filas = horizontal ? h : w, paso = horizontal ? 1 : w;
    for (let f = 0; f < filas; f++) {
      const ini = horizontal ? f * w : f;
      let suma = 0;
      for (let k = -r; k <= r; k++) suma += src[ini + Math.min(largo - 1, Math.max(0, k)) * paso];
      for (let k = 0; k < largo; k++) {
        dst[ini + k * paso] = suma / n;
        suma += src[ini + Math.min(largo - 1, k + r + 1) * paso] - src[ini + Math.max(0, k - r) * paso];
      }
    }
  };
  const desenfocar = async (canal, w, h, s) => {
    const b = new Float32Array(canal.length);
    for (const r of radiosCaja(s)) { if (r < 1) continue; pasada(canal, b, w, h, r, true); await quizas(); pasada(b, canal, w, h, r, false); await quizas(); }
    return canal;
  };
  // lectura bilineal: c = canal (paso 1) o RGBA (paso 4, desplazamiento o)
  const muestra = (c, w, h, x, y, paso, o) => {
    x = Math.min(w - 1.001, Math.max(0, x)); y = Math.min(h - 1.001, Math.max(0, y));
    const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, i = (y0 * w + x0) * paso + o, d = w * paso;
    const a = c[i], b = c[i + paso], e = c[i + d], g = c[i + d + paso];
    return a + (b - a) * fx + (e - a) * fy + (a - b - e + g) * fx * fy;
  };

  // el fondo: degradados en campana de 28 paradas (sin quiebres = sin aros), arriba se funde con el negro de la tarjeta,
  // y un grano finísimo (±4 niveles, media cero) para que no se vean escalones
  let grano = null;
  const pintarFondo = (ctx, W, H, k) => {
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = 'rgb(3, 6, 5)'; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    for (const [cx, cy, rx, ry, col, f, p] of LUCES) {
      ctx.save(); ctx.translate(cx * W, cy * H); ctx.scale(rx * W, ry * H);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      for (let i = 0; i <= 28; i++) g.addColorStop(i / 28, `rgba(${col[0]}, ${col[1]}, ${col[2]}, ${(f * campana(i / 28, p)).toFixed(4)})`);
      ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
    }
    ctx.globalCompositeOperation = 'source-over';
    const arriba = ctx.createLinearGradient(0, 0, 0, H * 0.5);
    for (let i = 0; i <= 28; i++) arriba.addColorStop(i / 28, `rgba(0, 0, 0, ${(1 - suave(i / 28)).toFixed(4)})`);
    ctx.fillStyle = arriba; ctx.fillRect(0, 0, W, H * 0.5);
    if (!grano) {
      grano = document.createElement('canvas'); grano.width = grano.height = 128;
      const gc = grano.getContext('2d'), im = gc.createImageData(128, 128); let sem = 7;
      for (let q = 0; q < im.data.length; q += 4) {
        sem = (Math.imul(sem, 1664525) + 1013904223) >>> 0; const v = sem / 4294967296 - 0.5;
        im.data[q] = im.data[q + 1] = im.data[q + 2] = v > 0 ? 255 : 0; im.data[q + 3] = Math.round(Math.abs(v) * 2 * 8);
      }
      gc.putImageData(im, 0, 0);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = ctx.createPattern(grano, 'repeat'); ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  };
  // la fecha y la hora van donde las puso el CSS (la línea base sale de un <i class="base"> de alto cero)
  const pintarTextos = (ctx, C, k) => {
    const kc = lienzo.offsetWidth / C.width;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (const el of textos) {
      const cs = getComputedStyle(el), r = el.getBoundingClientRect(), base = el.querySelector('.base');
      if (!base || !el.firstChild) continue;
      const esHora = el.classList.contains('bloqueo-hora');
      ctx.font = `${cs.fontWeight} ${parseFloat(cs.fontSize) * k}px ${cs.fontFamily}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = cs.color;
      ctx.shadowColor = esHora ? 'rgba(46, 217, 1, .32)' : 'transparent'; ctx.shadowBlur = esHora ? 28 * k : 0;
      ctx.fillText(el.firstChild.nodeValue.trim(), (r.left + r.width / 2 - C.left) * kc * k, (base.getBoundingClientRect().top - C.top) * kc * k);
      ctx.shadowBlur = 0;
    }
  };

  let turno = 0, urls = [];
  const pintar = async () => {
    const yo = ++turno, W = lienzo.offsetWidth, H = lienzo.offsetHeight;
    if (!W || !H) return;
    reloj = performance.now();
    const dpr = Math.min(window.devicePixelRatio || 1, 3), s = Math.min(dpr, 2);   // s: la copia de donde sale el vidrio
    const C = lienzo.getBoundingClientRect();
    // 1) la copia (fondo + texto) para el vidrio, y lo que se ve, a la resolución de la pantalla
    const copia = document.createElement('canvas'); copia.width = Math.round(W * s); copia.height = Math.round(H * s);
    const cctx = copia.getContext('2d');
    pintarFondo(cctx, W, H, s); pintarTextos(cctx, C, s);
    const visible = document.createElement('canvas'); visible.width = Math.round(W * dpr); visible.height = Math.round(H * dpr);
    const vctx = visible.getContext('2d');
    pintarFondo(vctx, W, H, dpr); pintarTextos(vctx, C, dpr);
    await quizas(); if (yo !== turno) return;
    lienzo.width = visible.width; lienzo.height = visible.height;
    lienzo.getContext('2d').drawImage(visible, 0, 0);
    caja.classList.add('pintado');

    // 2) el esmerilado, a la resolución de CSS (total, va desenfocado)
    const w = copia.width, h = copia.height, nitido = cctx.getImageData(0, 0, w, h).data;
    const chica = document.createElement('canvas'); chica.width = W; chica.height = H;
    const chctx = chica.getContext('2d'); chctx.imageSmoothingQuality = 'high'; chctx.drawImage(copia, 0, 0, W, H);
    const px = chctx.getImageData(0, 0, W, H).data, N = W * H, esmerilado = [];
    for (let c = 0; c < 3; c++) {
      const a = new Float32Array(N); for (let q = 0; q < N; q++) a[q] = px[q * 4 + c];
      esmerilado.push(await desenfocar(a, W, H, VIDRIO.esmerilado));
      if (yo !== turno) return;
    }

    // 3) el vidrio de cada aviso: la orilla, nítida y doblada; el centro, solo desenfocado (sin oscurecer: «un blur literal»)
    const listos = [];
    for (const av of avisos) {
      const aw = av.offsetWidth, ah = av.offsetHeight;
      if (!aw || !ah) continue;
      const R = av.getBoundingClientRect(), bw = Math.round(aw * s), bh = Math.round(ah * s);
      const radio = Math.min(VIDRIO.radio, ah / 2), bisel = Math.min(VIDRIO.bisel, ah / 2 - 2), hw = aw / 2, hh = ah / 2;
      const sdf = (x, y) => { const qx = Math.abs(x) - (hw - radio), qy = Math.abs(y) - (hh - radio);
        return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - radio; };
      // de un punto del aviso (px de CSS, sin su propia escala) a px de CSS del fondo
      const kx = R.width / aw, ky = R.height / ah, kc = W / C.width;
      const hc = document.createElement('canvas'); hc.width = bw; hc.height = bh;
      const hctx = hc.getContext('2d'), out = hctx.createImageData(bw, bh), o = out.data;
      for (let j = 0; j < bh; j++) {
        for (let i = 0; i < bw; i++) {
          const u = (i + 0.5) / s, v = (j + 0.5) / s, x = u - hw, y = v - hh, sd = sdf(x, y), q = (j * bw + i) * 4;
          let dx = 0, dy = 0, m = 1;
          if (sd < 0 && -sd < bisel) {
            const nx = sdf(x + 0.5, y) - sdf(x - 0.5, y), ny = sdf(x, y + 0.5) - sdf(x, y - 0.5), nl = Math.hypot(nx, ny) || 1;
            const f = VIDRIO.fuerza * Math.pow(1 + sd / bisel, 2.2);
            dx = -nx / nl * f; dy = -ny / nl * f;
            m = suave((-sd - bisel * 0.55) / (bisel * 0.45));
          }
          const X = (R.left - C.left + (u + dx) * kx) * kc, Y = (R.top - C.top + (v + dy) * ky) * kc;
          let r0 = 0, g0 = 0, b0 = 0;
          if (m < 1) { r0 = muestra(nitido, w, h, X * s, Y * s, 4, 0); g0 = muestra(nitido, w, h, X * s, Y * s, 4, 1); b0 = muestra(nitido, w, h, X * s, Y * s, 4, 2); }
          if (m > 0) {
            r0 += (muestra(esmerilado[0], W, H, X, Y, 1, 0) - r0) * m;
            g0 += (muestra(esmerilado[1], W, H, X, Y, 1, 0) - g0) * m;
            b0 += (muestra(esmerilado[2], W, H, X, Y, 1, 0) - b0) * m;
          }
          const L = 0.2126 * r0 + 0.7152 * g0 + 0.0722 * b0;            // un poco más de color, como el vidrio de Apple
          o[q] = L + (r0 - L) * 1.4; o[q + 1] = L + (g0 - L) * 1.4; o[q + 2] = L + (b0 - L) * 1.4; o[q + 3] = 255;
        }
        if ((j & 7) === 7) { await quizas(); if (yo !== turno) return; }
      }
      hctx.putImageData(out, 0, 0);
      listos.push([av, hc]);
    }
    // 4) se ponen todos juntos
    const nuevas = await Promise.all(listos.map(([av, hc]) => new Promise((r) => hc.toBlob((b) => r([av, b && URL.createObjectURL(b)])))));
    if (yo !== turno) { nuevas.forEach(([, u]) => u && URL.revokeObjectURL(u)); return; }
    urls.forEach((u) => URL.revokeObjectURL(u)); urls = [];
    for (const [av, url] of nuevas) {
      if (!url) continue;
      urls.push(url); av.style.setProperty('--vidrio', `url("${url}")`); av.classList.add('vidrio');
    }
  };

  let espera = 0, medida = '';
  const pedir = () => {
    const m = lienzo.offsetWidth + 'x' + lienzo.offsetHeight + '@' + (window.devicePixelRatio || 1);
    if (m === medida) return;
    clearTimeout(espera);
    espera = setTimeout(() => { medida = m; pintar(); }, 150);
  };
  const empezar = () => {
    pedir();
    if ('ResizeObserver' in window) { const ro = new ResizeObserver(pedir); ro.observe(caja); avisos.forEach((a) => ro.observe(a)); }
    else addEventListener('resize', pedir);
  };
  // cuando ya cargó la página y las letras (así no compite con lo de arriba)
  const listo = () => (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(() => setTimeout(empezar, 300));
  if (document.readyState === 'complete') listo(); else addEventListener('load', listo, { once: true });
})();

/* ── La barra de arriba, de vidrio líquido (2026-12-17): la orilla dobla lo que pasa por detrás, IGUAL en Safari/iPhone y Chrome ──
   Safari no deja deformar lo que hay DETRÁS de un elemento (backdrop-filter con filtros SVG solo existe en Chrome), pero sí lo
   que va DENTRO (filter: url()). Por eso una capa fija, pegada justo debajo de la barra, lleva una COPIA de lo que pasa por
   detrás (toda la página, hecha una vez y al día con lo que cambia), alineada con la de verdad, y a esa capa se le pone el filtro:
   la orilla casi nítida que dobla y el centro casi sin desenfoque (nada se oscurece: el menú se lee por la sombra fina de sus letras). La capa va al FINAL
   del body (así el código de la página nunca encuentra la copia antes que lo de verdad) y es inerte. Safari no mete en el
   filtro nada que vaya en una capa aparte de la tarjeta gráfica: en la copia los videos y los canvas van como imagen (los
   videos se refrescan mientras pasan por detrás), lo 3D va inclinado pero plano, sin will-change ni filtros, y solo siguen
   las animaciones que no van en una capa aparte. Safari además tiene un tope de área para el filtro y cuenta TODO lo que va en
   la copia, aunque esté recortado: la copia queda quieta, la ventana se desplaza por dentro hasta lo que queda detrás, y lo
   que está lejos de la barra se esconde (iPhone, 2026-12-17). Si aun así no se dibujara, se ve el vidrio de abajo. Con
   «reducir transparencia» se queda la barra esmerilada de siempre. */
// EN PAUSA (usuario, 2026-12-17: «por ahorita déjalo solo con blur, pongamos en pausa lo del liquid glass en la landing»): la
// barra queda con el vidrio esmerilado de siempre. Para volver a probarlo: VIDRIO_LIQUIDO = true
const VIDRIO_LIQUIDO = false;
(() => {
  if (!VIDRIO_LIQUIDO) return;
  const barra = document.querySelector('.cabecera .envoltura');
  const principal = document.getElementById('inicio');
  if (!barra || !principal || !window.matchMedia) return;
  if (matchMedia('(prefers-reduced-transparency: reduce)').matches) return;

  // el centro casi sin desenfoque (usuario: «lo que se le pone atrás para que se pueda leer el texto no se tiene que notar»);
  // el menú se lee por la sombra fina de sus letras (estilos.css), no por oscurecer el vidrio
  const BLUR = 0.4, CENTRO = 1.6, FUERZA = 10, BISEL = 14;   // orilla fina (antes 24 px de 64: un título grande detrás salía estirado en rayas)   // px de CSS; con fuerza 17 y bisel 22 la orilla se plegaba (mosaico)
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute; width:0; height:0; overflow:hidden';
  const capa = document.createElement('div');
  capa.className = 'vidrio-cabecera';
  capa.setAttribute('aria-hidden', 'true');
  capa.setAttribute('inert', '');
  // dentro, la ventana con el filtro y, dentro de ella, el recorte que se desplaza hasta lo que queda detrás. Si el mismo
  // elemento que lleva el filtro se desplaza, Safari no lo dibuja; con el desplazamiento un nivel más adentro, sí
  // la ventana es ORLA px más grande que la barra por cada lado (la capa la recorta a la píldora): con el paso que dobla la orilla,
  // Safari deja sin dibujar una franja de abajo del filtro (de 10 a 25 px, según dónde va), que así cae fuera de lo que se ve
  const ORLA = 40;
  const ventana = document.createElement('div');
  ventana.className = 'vidrio-ventana';
  ventana.style.inset = -ORLA + 'px';
  const recorte = document.createElement('div');
  recorte.className = 'vidrio-recorte';
  const lienzo = document.createElement('div');
  lienzo.className = 'vidrio-copia';
  lienzo.style.cssText = `box-sizing: content-box; padding: ${ORLA}px`;   // con margen, la ventana más grande se puede desplazar hasta las orillas
  recorte.appendChild(lienzo);
  ventana.appendChild(recorte);
  capa.appendChild(ventana);
  // debajo, el mismo vidrio casi sin desenfoque pero sin la orilla que dobla (backdrop-filter): el respaldo, por si Safari no
  // dibujara la copia. Ya no se esconde la copia al deslizar rápido (usuario: «si scrolleo rápido no se dobla»)
  const base = document.createElement('div');
  base.className = 'vidrio-cabecera-base';
  base.setAttribute('aria-hidden', 'true');
  document.body.append(svg, base, capa);

  const sdfPildora = (hw, hh, r) => (x, y) => { const qx = Math.abs(x) - (hw - r), qy = Math.abs(y) - (hh - r);
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r; };
  const pintarMapa = (W, H, pintar) => {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'), img = g.createImageData(W, H);
    pintar(img.data); g.putImageData(img, 0, 0); return c.toDataURL();
  };
  // en la orilla, cada punto toma la imagen de más adentro (fuerte en el borde, nada pasado el bisel); R = x, G = y, 128 = quieto
  const mapa = (W, H, r, bisel, S, P) => pintarMapa(W + 2 * P, H + 2 * P, (d) => {
    const sdf = sdfPildora(W / 2, H / 2, r), WW = W + 2 * P, HH = H + 2 * P;
    for (let j = 0; j < HH; j++) for (let i = 0; i < WW; i++) {
      const x = i + 0.5 - WW / 2, y = j + 0.5 - HH / 2, k = (j * WW + i) * 4, sd = sdf(x, y);
      let dx = 0, dy = 0;
      if (sd < 0 && -sd < bisel) {
        const nx = sdf(x + 0.5, y) - sdf(x - 0.5, y), ny = sdf(x, y + 0.5) - sdf(x, y - 0.5), nl = Math.hypot(nx, ny) || 1;
        const m = FUERZA * Math.pow(1 + sd / bisel, 2.2);
        dx = -nx / nl * m; dy = -ny / nl * m;
      }
      d[k] = Math.round(255 * Math.min(1, Math.max(0, 0.5 + dx / S)));
      d[k + 1] = Math.round(255 * Math.min(1, Math.max(0, 0.5 + dy / S)));
      d[k + 2] = 128; d[k + 3] = 255;
    }
  });
  // el centro esmerilado: 0 en la orilla, sube suave entre el 55 % y el 100 % del bisel
  const mascara = (W, H, r, bisel, P) => pintarMapa(W + 2 * P, H + 2 * P, (d) => {
    const sdf = sdfPildora(W / 2, H / 2, r), WW = W + 2 * P, HH = H + 2 * P;
    for (let j = 0; j < HH; j++) for (let i = 0; i < WW; i++) {
      const t = Math.min(1, Math.max(0, (-sdf(i + 0.5 - WW / 2, j + 0.5 - HH / 2) - bisel * 0.55) / (bisel * 0.45))), k = (j * WW + i) * 4;
      d[k] = d[k + 1] = d[k + 2] = 255; d[k + 3] = Math.round(255 * t * t * (3 - 2 * t));
    }
  });

  // la capa, a la medida y en el lugar exacto de la barra; el filtro, a esa medida
  let n = 0, medida = '', caja = null;
  const armar = () => {
    caja = barra.getBoundingClientRect();
    for (const e of [capa, base]) {
      e.style.left = caja.left + 'px'; e.style.top = caja.top + 'px'; e.style.width = caja.width + 'px'; e.style.height = caja.height + 'px';
    }
    const W = Math.round(caja.width), H = Math.round(caja.height);
    if (!W || !H || medida === W + 'x' + H) return;
    medida = W + 'x' + H;
    const r = H / 2, bisel = Math.min(BISEL, r - 2), S = 2 * FUERZA + 4, id = 'vidrio-cabecera-' + (++n);
    // zona del filtro en proporción a la caja (Safari mide las coordenadas de página distinto que Chrome); los mapas la llenan solos
    svg.innerHTML = `<filter id="${id}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">` +
      `<feGaussianBlur in="SourceGraphic" stdDeviation="${BLUR}" edgeMode="duplicate" result="b"/>` +
      `<feImage href="${mapa(W, H, r, bisel, S, ORLA)}" preserveAspectRatio="none" result="m"/>` +
      `<feDisplacementMap in="b" in2="m" scale="${S}" xChannelSelector="R" yChannelSelector="G" result="d"/>` +
      `<feGaussianBlur in="SourceGraphic" stdDeviation="${CENTRO}" edgeMode="duplicate" result="e"/>` +
      `<feImage href="${mascara(W, H, r, bisel, ORLA)}" preserveAspectRatio="none" result="k"/>` +
      `<feComposite in="e" in2="k" operator="in" result="c"/>` +
      `<feMerge result="t"><feMergeNode in="d"/><feMergeNode in="c"/></feMerge>` +
      `<feColorMatrix in="t" type="saturate" values="1.5"/></filter>`;
    ventana.style.filter = `url(#${id})`;
    barra.classList.add('liquido');
  };

  // ── la copia: TODA la página, sección por sección (se hace una vez, en ratos libres) y al día con lo que cambia ──
  // (antes se rehacía cada vez que cambiaban las secciones que cruzan la barra, y al deslizar rápido daba tirones)
  const secciones = [...principal.children];
  const copias = new Map();           // sección → { clon, piezas, fijos, pares, congeladas, arriba }
  const gemelo = new WeakMap();       // cada elemento de verdad → el suyo en la copia
  const deVerdad = new WeakMap();     // y al revés
  const repetidas = new WeakMap();    // cada elemento de la copia → las animaciones hechas con código que ya repite
  let replicas = [];                  // [la de la copia, la de verdad]
  let medidas = [], hechas = 0, x0 = 0, fy = 0, movio = 0, yAntes = -1;
  const medirPagina = () => {
    x0 = principal.getBoundingClientRect().left;
    medidas = secciones.map((s) => { const r = s.getBoundingClientRect(); return [r.top + scrollY, r.bottom + scrollY]; });
  };
  const comoImagen = (orig, clon, src) => {
    const cs = getComputedStyle(orig), img = document.createElement('img');
    img.alt = ''; img.className = clon.className;
    for (const p of ['position', 'top', 'left', 'right', 'bottom', 'margin', 'display', 'opacity', 'z-index', 'object-fit', 'object-position', 'border-radius', 'box-shadow'])
      img.style.setProperty(p, cs.getPropertyValue(p));
    img.style.width = orig.offsetWidth + 'px'; img.style.height = orig.offsetHeight + 'px';
    if (img.style.display === 'inline') img.style.display = 'block';
    if (src) img.src = src;
    clon.replaceWith(img);
    return img;
  };
  const cuadro = (video, ancho) => {
    try {
      if (!video.videoWidth) return video.poster || '';
      const c = document.createElement('canvas'), k = ancho / video.videoWidth;
      c.width = Math.max(1, Math.round(ancho)); c.height = Math.max(1, Math.round(video.videoHeight * k));
      c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.72);
    } catch (e) { return video.poster || ''; }
  };
  // el video en la copia: un cuadro entero de fondo y encima, a buena resolución, la franja que pasa por detrás de la barra,
  // que se rehace con cada cuadro nuevo del video (usuario: «el video se ve frame por frame y eso se ve muy mal»)
  const comoVideo = (orig, clon) => {
    const cs = getComputedStyle(orig), caja = document.createElement('div');
    for (const p of ['position', 'top', 'left', 'right', 'bottom', 'margin', 'display', 'opacity', 'z-index', 'border-radius', 'box-shadow'])
      caja.style.setProperty(p, cs.getPropertyValue(p));
    if (caja.style.display === 'inline') caja.style.display = 'block';
    // sin nada posicionado (cada capa posicionada Safari la pasa entera por el filtro, y eso lo hace lento): la caja va en el flujo,
    // el cuadro entero como imagen de fondo y la franja como imagen normal, corrida hacia abajo con su margen
    if (cs.position === 'relative' && !parseFloat(cs.top) && !parseFloat(cs.left)) caja.style.position = 'static';
    caja.style.width = orig.offsetWidth + 'px'; caja.style.height = orig.offsetHeight + 'px';
    caja.style.overflow = 'hidden'; caja.style.backgroundColor = '#0a0a0a';
    caja.style.backgroundSize = cs.objectFit === 'contain' ? 'contain' : cs.objectFit === 'fill' ? '100% 100%' : 'cover';
    caja.style.backgroundPosition = cs.objectPosition; caja.style.backgroundRepeat = 'no-repeat';
    const franja = document.createElement('img');
    franja.alt = '';
    franja.style.cssText = 'display:block; width:100%; height:0; margin:0';
    const src = cuadro(orig, orig.offsetWidth * 0.75);
    if (src) caja.style.backgroundImage = `url("${src}")`;
    caja.append(franja);
    clon.replaceWith(caja);
    return { v: orig, caja, franja, fit: cs.objectFit, desde: 0, hasta: 0, t: -1, ocupado: false, vigila: false };
  };
  const estiloVideo = (p) => {
    const cs = getComputedStyle(p.v), vis = p.caja.style.visibility;
    for (const k of ['opacity', 'border-radius', 'box-shadow', 'z-index']) p.caja.style.setProperty(k, cs.getPropertyValue(k));
    p.caja.style.display = cs.display === 'none' ? 'none' : (cs.display === 'inline' ? 'block' : cs.display);
    p.caja.style.visibility = vis;
  };
  const ESCALA = Math.min(2, window.devicePixelRatio || 1), MARGEN_VIDEO = 50;
  const lienzoVideo = document.createElement('canvas');
  const necesita = (p, r) => {                         // la franja del video (en px de su caja) que hace falta ahora
    const k = p.v.offsetHeight / (r.height || 1);
    return [(caja.top - ORLA - r.top) * k, (caja.bottom + ORLA - r.top) * k];
  };
  const capturar = (p, r) => {
    const v = p.v, bw = v.offsetWidth, bh = v.offsetHeight;
    if (p.ocupado || !v.videoWidth || !bw || !bh) return;
    const k = bh / (r.height || 1);
    const y0 = Math.max(0, (caja.top - ORLA - MARGEN_VIDEO - r.top) * k), y1 = Math.min(bh, (caja.bottom + ORLA + MARGEN_VIDEO - r.top) * k);
    if (y1 - y0 < 1) return;
    const vw = v.videoWidth, vh = v.videoHeight;
    let ex, ey;                                        // de px del video a px de la caja (object-fit)
    if (p.fit === 'fill') { ex = bw / vw; ey = bh / vh; } else { ex = ey = p.fit === 'contain' ? Math.min(bw / vw, bh / vh) : Math.max(bw / vw, bh / vh); }
    const ox = (bw - vw * ex) / 2, oy = (bh - vh * ey) / 2;
    const sx0 = Math.max(0, -ox / ex), sx1 = Math.min(vw, (bw - ox) / ex), sy0 = Math.max(0, (y0 - oy) / ey), sy1 = Math.min(vh, (y1 - oy) / ey);
    if (sx1 <= sx0 || sy1 <= sy0) return;
    const c = lienzoVideo, g = c.getContext('2d');
    c.width = Math.max(1, Math.round(bw * ESCALA)); c.height = Math.max(1, Math.round((y1 - y0) * ESCALA));
    g.fillStyle = '#0a0a0a'; g.fillRect(0, 0, c.width, c.height);
    try {
      g.drawImage(v, sx0, sy0, sx1 - sx0, sy1 - sy0, (sx0 * ex + ox) * ESCALA, (sy0 * ey + oy - y0) * ESCALA, (sx1 - sx0) * ex * ESCALA, (sy1 - sy0) * ey * ESCALA);
    } catch (e) { return; }
    const url = c.toDataURL('image/jpeg', 0.82), im = new Image();
    p.ocupado = true; p.t = v.currentTime;
    im.src = url;
    (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(() => {   // se cambia ya lista: sin parpadeo
      p.franja.src = url; p.franja.style.marginTop = y0 + 'px'; p.franja.style.height = (y1 - y0) + 'px';
      p.desde = y0; p.hasta = y1; p.ocupado = false;
    });
  };
  const cerca = (r) => r.bottom > caja.top - ORLA - 10 && r.top < caja.bottom + ORLA + 10 && r.height > 0;
  const seguirVideo = (p) => {                         // con cada cuadro nuevo del video, mientras pasa por detrás
    if (p.vigila) return;
    p.vigila = true;
    const otro = () => { if (p.v.requestVideoFrameCallback) p.v.requestVideoFrameCallback(tic); else requestAnimationFrame(tic); };
    const tic = () => {
      const r = p.v.getBoundingClientRect();
      if (!p.caja.isConnected || !cerca(r) || document.hidden) { p.vigila = false; return; }
      if (p.v.currentTime !== p.t) capturar(p, r);
      otro();
    };
    otro();
  };

  // lo 3D va plano (una capa 3D Safari no la mete en el filtro): la misma inclinación vista de frente, sin profundidad
  const plano = (t) => { const m = t.slice(9, -1).split(',').map(Number); return `matrix(${m[0]}, ${m[1]}, ${m[4]}, ${m[5]}, ${m[12]}, ${m[13]})`; };
  // las animaciones que Safari pone en una capa aparte (movimiento, transparencia, filtros) no pueden ir en la copia: ahí van
  // con su valor de cada momento (se repasan seguido mientras andan). Las demás (las líneas que se dibujan, los brillos)
  // siguen andando en la copia, al mismo ritmo: las de CSS son las del clon; las que se hacen con código se repiten en el clon
  const MUEVEN = new Set(['transform', 'translate', 'rotate', 'scale', 'opacity', 'filter', 'backdropFilter', 'webkitBackdropFilter', 'webkitFilter']);
  const QUITAR = new Set(['offset', 'easing', 'composite', 'computedOffset']);
  const esCSS = (x) => typeof CSSAnimation !== 'undefined' && x instanceof CSSAnimation;
  const animacionesDe = (e) => (e.getAnimations ? e.getAnimations() : []).filter((x) => !(typeof CSSTransition !== 'undefined' && x instanceof CSSTransition)
    && !(x.effect && x.effect.pseudoElement));
  const congelar = (o, c, props) => {
    const cs = getComputedStyle(o);
    for (const p of props) if (p in cs) c.style[p] = cs[p];
    if (cs.transform.startsWith('matrix3d')) c.style.transform = plano(cs.transform);
    invisible(c, cs);
  };
  // lo que todavía no aparece (opacidad 0: las letras de los títulos y las tarjetas antes de revelarse) es invisible, pero con
  // opacidad 0 y su transform cada pieza es una capa aparte que Safari igual pasa por el filtro. En la copia va con opacidad
  // normal, escondido y sin transform: mismo lugar, no se ve, y no es capa. Cuando aparece de verdad, aparece en la copia
  const invisible = (c, cs) => {
    if (parseFloat(cs.opacity) === 0) {              // (siempre la de verdad: la de la copia la pone esto mismo)
      c.style.opacity = '1'; c.style.visibility = 'hidden'; c.style.transform = 'none'; c.style.translate = 'none'; c.style.scale = 'none';
      c.dataset.vidrioNoAparece = '';
    } else if ('vidrioNoAparece' in c.dataset) { delete c.dataset.vidrioNoAparece; c.style.visibility = ''; }
  };
  // en la copia, lo «relative» que no se corre, no tiene z-index y no tiene nada colocado respecto de él (hijos absolute, o un
  // ::before/::after absolute suyo o de un hijo normal) va normal: cada capa posicionada Safari la pinta ENTERA en cada cuadro.
  // Se mira YA en la copia, donde no están la luz del borde de las tarjetas ni otros adornos que la copia no lleva
  const PSEUDO = ['::before', '::after'];
  const conAdorno = (e) => PSEUDO.some((ps) => { const x = getComputedStyle(e, ps); return x.display !== 'none' && x.content !== 'none' && x.content !== 'normal' && /^(absolute|fixed)$/.test(x.position); });
  const aplanar = (c) => {
    const cs = getComputedStyle(c);
    if (cs.position !== 'relative' || cs.zIndex !== 'auto' || parseFloat(cs.top) || parseFloat(cs.left) || parseFloat(cs.bottom) || parseFloat(cs.right)) return;
    if (conAdorno(c)) return;
    for (const h of c.querySelectorAll('*')) {
      if (h.offsetParent !== c) continue;
      const hp = getComputedStyle(h);
      if (hp.display === 'none') continue;
      if (hp.position === 'absolute' || hp.position === 'fixed' || (hp.position === 'static' && conAdorno(h))) return;
    }
    c.style.position = 'static';
  };
  // una inclinación que ya casi no se nota (el video del inicio se endereza al bajar) va sin transform: una capa menos
  const casiNada = (t) => { const m = /^matrix\(([^)]*)\)$/.exec(t); if (!m) return false; const [a, b, c, d, e, f] = m[1].split(',').map(Number);
    return Math.abs(a - 1) < .01 && Math.abs(d - 1) < .01 && Math.abs(b) < .01 && Math.abs(c) < .01 && Math.abs(e) < .5 && Math.abs(f) < .5; };
  // las sombras grandes y difuminadas de afuera (la del teléfono es de 90 px) no van en la copia: sobre la página negra no se
  // ven, y Safari las pinta enteras en cada cuadro (el teléfono de «La app» hacía cada cuadro 25 ms más lento). Las finas y las
  // de adentro (bordes, brillos) se quedan
  const partes = (v) => { const out = []; let d = 0, i0 = 0; for (let i = 0; i < v.length; i++) { const ch = v[i]; if (ch === '(') d++; else if (ch === ')') d--; else if (ch === ',' && !d) { out.push(v.slice(i0, i)); i0 = i + 1; } } out.push(v.slice(i0)); return out; };
  const sinSombraGrande = (v) => {
    if (!v || v === 'none') return null;
    const quedan = partes(v).filter((x) => { const n = (x.replace(/rgba?\([^)]*\)/g, '').match(/-?[\d.]+px/g) || []).map(parseFloat); return /inset/.test(x) || (n[2] || 0) < 16; });
    return quedan.length === partes(v).length ? null : (quedan.join(',') || 'none');
  };
  // lo que se le hace a cada elemento de la copia (también cada vez que lo de verdad cambia de clase o de estilo)
  const ajustar = (o, c, cp) => {
    const cs = getComputedStyle(o), a = animacionesDe(o);
    if (a.length) {
      const props = new Set(a.flatMap((x) => x.effect.getKeyframes().flatMap((k) => Object.keys(k))).filter((p) => !QUITAR.has(p)));
      if ([...props].some((p) => MUEVEN.has(p))) {
        congelar(o, c, props);
        if (!cp.congeladas.some((x) => x[0] === o)) cp.congeladas.push([o, c, props]);
      } else {
        if (a.some(esCSS)) c.setAttribute('data-vidrio-anima', '');
        if (c.isConnected) sincronizar(o, c, a); else cp.porSincronizar.push([o, c, a]);
      }
    }
    if (cs.transform.startsWith('matrix3d')) c.style.transform = plano(cs.transform);
    if (casiNada(c.style.transform || cs.transform)) c.style.transform = 'none';
    // también lo 3D hecho con translate/rotate/scale sueltos (el botón «Toca para escuchar» lleva translate: 0 0 22px): con uno
    // solo en la copia, Safari deja el vidrio vacío (se veía transparente, sin doblar)
    const tr = (cs.translate || 'none').split(' ');
    if (tr.length > 2) c.style.translate = tr.slice(0, 2).join(' ');
    const ro = cs.rotate || 'none';
    if (ro !== 'none' && !/^(z |[-\d.]+(deg|rad|turn|grad)$)/.test(ro) && !/^0 0 1 /.test(ro)) c.style.rotate = 'none';
    const sc = (cs.scale || 'none').split(' ');
    if (sc.length > 2) c.style.scale = sc.slice(0, 2).join(' ');
    const sombra = sinSombraGrande(cs.boxShadow);
    if (sombra) c.style.boxShadow = sombra;
    if (cs.position === 'sticky') {                    // lo «sticky» se acomoda luego a donde está de verdad
      const f = cp.fijos.find((x) => x[0] === o);
      c.style.position = 'relative'; c.style.top = f ? f[3] : '0px';
      if (f) f[1] = c; else cp.fijos.push([o, c, 0, '0px']);
    }
    const pz = cp.piezaDe && cp.piezaDe.get(c);       // lo escondido por estar lejos, sigue escondido
    invisible(c, cs);
    if (pz) { pz[6] = c.style.visibility; if (pz[4] === 'hidden') c.style.visibility = 'hidden'; else pz[4] = pz[6]; }
    if (c.isConnected && cs.position !== 'sticky') { c.style.position = c.style.position === 'static' ? '' : c.style.position; aplanar(c); }
  };
  const sincronizar = (o, c, a) => {
    const propias = c.getAnimations ? c.getAnimations() : [];
    let ya = repetidas.get(c);
    if (!ya) repetidas.set(c, ya = new Set());
    for (const x of a) {
      if (x.currentTime === null) continue;
      let y;
      if (esCSS(x)) y = propias.find((z) => z.animationName === x.animationName);
      else if (!ya.has(x)) { y = c.animate(x.effect.getKeyframes().map(({ computedOffset, ...k }) => k), x.effect.getTiming()); replicas.push([y, x]); ya.add(x); }
      if (!y) continue;
      y.currentTime = x.currentTime;
      if (x.playState === 'paused') y.pause();
    }
  };
  const limpiar = (orig, clon, cp) => {
    const oT = [orig, ...orig.querySelectorAll('*')], cT = [clon, ...clon.querySelectorAll('*')];
    for (let i = 0; i < oT.length; i++) {
      gemelo.set(oT[i], cT[i]); deVerdad.set(cT[i], oT[i]);
      ajustar(oT[i], cT[i], cp);
      if (oT[i].tagName === 'IMG' && cT[i].loading === 'lazy') {   // la foto de la copia, en cuanto la de verdad ya está
        const c = cT[i];
        if (oT[i].complete) c.loading = 'eager'; else oT[i].addEventListener('load', () => { c.loading = 'eager'; }, { once: true });
      }
    }
    orig.querySelectorAll('video').forEach((v) => {
      const p = comoVideo(v, gemelo.get(v));
      gemelo.set(v, p.caja); cp.pares.push(p);
    });
    orig.querySelectorAll('canvas').forEach((c) => {
      let src = ''; try { src = c.toDataURL(); } catch (e) { /* sin copia */ }
      gemelo.set(c, comoImagen(c, gemelo.get(c), src));
    });
  };

  // Safari pasa por el filtro TODO lo que va visible en la copia, aunque quede recortado: con mucho, no dibuja el vidrio (tope
  // de área) o lo dibuja lento (con 600 px alrededor, cada cuadro tardaba mucho). Por eso en la copia solo se ve lo que está a
  // menos de CERCA px de la barra, y se vuelve a mirar cada vez que la barra se corre MOVER px. Cada pieza lleva el alto de todo
  // lo que tiene adentro: se esconde solo si todo eso queda lejos. Lo «sticky» y lo de adentro de un video no se miden.
  // [elemento, arriba, abajo, índice del de afuera, visibilidad puesta, lejos, la suya]
  const CERCA = 60, MOVER = 20;
  let banda = null;
  const medirSeccion = (cp) => {
    const l0 = lienzo.getBoundingClientRect().top, t0 = recorte.getBoundingClientRect().top - recorte.scrollTop;
    cp.arriba = cp.clon.getBoundingClientRect().top - t0;                 // dónde empieza la sección dentro del vidrio
    for (const f of cp.fijos) f[2] = f[1].getBoundingClientRect().top - t0 - (parseFloat(f[1].style.top) || 0);
    const fuera = [...cp.fijos.map((f) => f[1]), ...cp.pares.map((p) => p.caja)];
    const els = [cp.clon, ...cp.clon.querySelectorAll('*')], indice = new Map(), ps = [];
    // al volver a medir, «la suya» sale de la medida anterior (si no, lo escondido por lejos se tomaba como suyo y no volvía)
    const antes = cp.piezaDe;
    cp.piezaDe = new Map();
    for (const e of els) {
      const de = indice.has(e.parentElement) ? indice.get(e.parentElement) : -1;
      if (de < 0 && e !== cp.clon) continue;           // adentro de algo que no se mide
      if (fuera.some((x) => x !== e && x.contains(e))) continue;
      const fijo = cp.fijos.some((f) => f[1] === e);
      const r = (fijo ? e.parentElement : e).getBoundingClientRect(), vacia = !r.width && !r.height;   // el «sticky» va por todo lo que lo contiene
      const previa = antes && antes.get(e);
      const pz = [e, vacia ? Infinity : r.top - l0, vacia ? -Infinity : r.bottom - l0, de, e.style.visibility, false, previa ? previa[6] : e.style.visibility];
      indice.set(e, ps.length); ps.push(pz); cp.piezaDe.set(e, pz);
    }
    for (let i = ps.length - 1; i > 0; i--) {          // de adentro hacia afuera: cada uno agranda al de afuera
      const p = ps[i], q = ps[p[3]];
      if (p[1] < q[1]) q[1] = p[1];
      if (p[2] > q[2]) q[2] = p[2];
    }
    cp.piezas = ps; banda = null;
  };
  const podar = (sy) => {
    if (banda !== null && Math.abs(sy - banda) < MOVER) return;
    banda = sy;
    const a = sy + ORLA - CERCA, b = sy + ORLA + caja.height + CERCA;
    for (const cp of copias.values()) {
      const ps = cp.piezas;
      if (!ps.length) continue;
      for (let i = 0; i < ps.length; i++) {            // en orden: el de afuera antes que lo de adentro
        const p = ps[i], padre = i ? ps[p[3]] : null;
        p[5] = p[2] < a || p[1] > b;
        const quiero = p[5] && !(padre && padre[5]) ? 'hidden' : p[6];
        if (p[4] !== quiero) { p[4] = quiero; p[0].style.visibility = quiero; }
        if (!i && p[5]) break;                         // la sección entera queda lejos: lo de adentro se esconde con ella
      }
    }
  };

  const clonarSeccion = (s) => {
    const cp = { clon: s.cloneNode(true), piezas: [], fijos: [], pares: [], congeladas: [], porSincronizar: [], arriba: 0 };
    const vieja = copias.get(s);
    if (vieja) for (const f of vieja.fijos) cp.fijos.push([f[0], null, 0, f[3]]);   // el «sticky» sigue donde iba
    limpiar(s, cp.clon, cp);
    cp.fijos = cp.fijos.filter((f) => f[1]);
    recorte.style.transform = '';                      // sin la fracción, para medir bien
    if (vieja) vieja.clon.replaceWith(cp.clon); else lienzo.appendChild(cp.clon);
    copias.set(s, cp);
    for (const e of [cp.clon, ...cp.clon.querySelectorAll('*')]) if (!cp.fijos.some((f) => f[1] === e)) aplanar(e);
    for (const [o, c, a] of cp.porSincronizar) sincronizar(o, c, a);
    cp.porSincronizar = [];
    medirSeccion(cp);
  };
  // la primera vez: una sección por vez, en orden (así la página no se traba al abrir); si la barra llega antes, ya
  const hastaSeccion = (k) => { while (hechas <= Math.min(k, secciones.length - 1)) clonarSeccion(secciones[hechas++]); };
  const seguirCopiando = () => {
    if (hechas >= secciones.length) { medirTodo(); return; }
    if (performance.now() - movio < 250) { setTimeout(seguirCopiando, 150); return; }   // mientras se desliza, no: sería un tirón
    hastaSeccion(hechas); setTimeout(seguirCopiando, 30);
  };

  // ── al día: lo que cambia de clase o de estilo se pasa a su copia; lo que cambia de contenido rehace esa sección ──
  const sucias = new Set();
  let esperaSucias = 0;
  const seccionDe = (e) => { while (e && e.parentElement !== principal) e = e.parentElement; return e; };
  const rehacer = () => {
    esperaSucias = 0;
    if (performance.now() - movio < 180) { esperaSucias = setTimeout(rehacer, 120); return; }   // mientras se desliza, no
    for (const s of sucias) if (copias.has(s)) clonarSeccion(s);
    sucias.clear();
    banda = null; colocar();
  };
  const ensuciar = (s) => { if (!s || !copias.has(s)) return; sucias.add(s); if (!esperaSucias) esperaSucias = setTimeout(rehacer, 150); };
  new MutationObserver((cambios) => {
    for (const m of cambios) {
      const e = m.target.nodeType === 1 ? m.target : m.target.parentElement;
      const s = seccionDe(e), cp = s && copias.get(s);
      if (!cp || sucias.has(s)) continue;
      if (m.type === 'attributes') {
        const c = gemelo.get(e);
        if (!c || !c.isConnected) { ensuciar(s); continue; }
        if (e.tagName === 'VIDEO') { const p = cp.pares.find((x) => x.v === e); if (p) { p.t = -1; estiloVideo(p); } continue; }
        if (e.tagName === 'CANVAS') continue;
        const n = m.attributeName;
        if (e.hasAttribute(n)) c.setAttribute(n, e.getAttribute(n)); else c.removeAttribute(n);
        if (n === 'class') c.removeAttribute('data-vidrio-anima');
        ajustar(e, c, cp);
        if (n === 'class') for (const h of e.querySelectorAll('*')) { const ch = gemelo.get(h); if (ch && ch.isConnected && h.tagName !== 'VIDEO' && h.tagName !== 'CANVAS') ajustar(h, ch, cp); }
        if (n === 'class') for (const p of cp.pares) if (e.contains(p.v)) estiloVideo(p);
        e.querySelectorAll('canvas').forEach((k) => {   // un lienzo que se terminó de pintar (avisos): su imagen otra vez
          const ci = gemelo.get(k); if (!ci || !ci.isConnected) return;
          try { ci.src = k.toDataURL(); } catch (x) { /* sin copia */ }
        });
      } else if (m.type === 'characterData') {
        const c = gemelo.get(e), i = e ? [...e.childNodes].indexOf(m.target) : -1;
        if (c && i >= 0 && c.childNodes[i] && c.childNodes[i].nodeType === 3) c.childNodes[i].data = m.target.data; else ensuciar(s);
      } else ensuciar(s);
    }
  }).observe(principal, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'src', 'open'] });

  // seguido (10 veces por segundo): las animaciones que Safari no deja en la copia, con su valor de ahora (solo cerca de la
  // barra); y cada medio segundo, las animaciones nuevas hechas con código, y las que lo de verdad canceló
  let vuelta = 0;
  setInterval(() => {
    if (!caja || document.hidden) return;
    const k = seccionEn(scrollY + caja.top);
    for (const s of secciones.slice(Math.max(0, k - 1), k + 2)) {
      const cp = copias.get(s);
      if (!cp) continue;
      for (const p of cp.pares) estiloVideo(p);       // si aparece con un fundido, la copia también
      // lo que estaba sin aparecer y ya apareció sin que nada cambie en la página (las letras de los títulos se revelan con una
      // animación hecha con código que al terminar se borra): en la copia aparece también (si no, salían palabras a pedazos)
      for (const c of cp.clon.querySelectorAll('[data-vidrio-no-aparece]')) {
        const o = deVerdad.get(c);
        if (!o) continue;
        invisible(c, getComputedStyle(o));
        const pz = cp.piezaDe && cp.piezaDe.get(c);
        if (pz) { pz[6] = c.style.visibility; if (pz[4] === 'hidden') c.style.visibility = 'hidden'; else pz[4] = pz[6]; }
      }
      cp.congeladas = cp.congeladas.filter(([o, c, props]) => {
        congelar(o, c, props);
        const pz = cp.piezaDe && cp.piezaDe.get(c);   // lo suyo (puede haber aparecido), y lo escondido por estar lejos, escondido
        if (pz) { pz[6] = c.style.visibility; if (pz[4] === 'hidden') c.style.visibility = 'hidden'; else pz[4] = pz[6]; }
        return animacionesDe(o).some((x) => x.playState === 'running');
      });
    }
    if (++vuelta % 5) return;
    for (const x of document.getAnimations()) {
      const e = x.effect && x.effect.target;
      if (!e || esCSS(x) || x.effect.pseudoElement || (typeof CSSTransition !== 'undefined' && x instanceof CSSTransition)) continue;
      const s = seccionDe(e), cp = s && copias.get(s), c = gemelo.get(e);
      if (!cp || !c || !c.isConnected || (repetidas.get(c) && repetidas.get(c).has(x)) || cp.congeladas.some((z) => z[0] === e)) continue;
      ajustar(e, c, cp);
    }
    replicas = replicas.filter(([y, x]) => {           // lo de verdad la canceló o la copia ya no está: fuera
      if (x.playState === 'idle' || !y.effect || !y.effect.target || !y.effect.target.isConnected) { y.cancel(); return false; }
      return y.playState !== 'finished' || x.playState !== 'finished';
    });
  }, 100);

  // se mide todo otra vez cuando la página cambia de alto (fotos, letras); si una copia no quedó del alto de su sección, se rehace
  let esperaMedida = 0;
  const medirTodo = () => {
    esperaMedida = 0;
    if (performance.now() - movio < 180) { esperaMedida = setTimeout(medirTodo, 150); return; }
    medirPagina();
    secciones.forEach((s, i) => {
      const cp = copias.get(s);
      if (!cp) return;
      if (Math.abs(cp.clon.offsetHeight - s.offsetHeight) > 1) ensuciar(s);
      medirSeccion(cp);
    });
    colocar();
  };
  const pedirMedida = () => { if (!esperaMedida) esperaMedida = setTimeout(medirTodo, 200); };

  const seccionEn = (y) => {                           // la sección que está en esa altura de la página
    let k = 0;
    while (k + 1 < medidas.length && medidas[k + 1][0] <= y) k++;
    return k;
  };
  let paso = 0;
  const colocar = () => {
    paso = 0;
    if (!caja || !medidas.length) return;
    if (scrollY !== yAntes) { yAntes = scrollY; movio = performance.now(); }
    const yb = scrollY + caja.top, k = seccionEn(yb);
    hastaSeccion(k + 1);
    const cp = copias.get(secciones[k]);
    if (!cp) return;
    // primero se lee todo, después se escribe
    const fijos = [], videos = [];
    for (const s of secciones.slice(Math.max(0, k - 1), k + 2)) {
      const c = copias.get(s);
      if (!c) continue;
      for (const f of c.fijos) fijos.push([f, f[0].getBoundingClientRect().top]);
      for (const p of c.pares) videos.push([p, p.v.getBoundingClientRect()]);
    }
    const sy = cp.arriba + (yb - medidas[k][0]);      // la ventanita, hasta lo que queda detrás (desde la sección de la barra)
    podar(sy - ORLA);
    const ey = sy - ORLA, ex = caja.left - x0;
    recorte.scrollTop = ey; recorte.scrollLeft = ex;
    // Safari desplaza solo de a píxel entero: lo que falta (la fracción) lo corre el recorte, si no queda 1 px fuera de lugar.
    // En el recorte y no en la copia: con un transform la copia sería una capa propia, y Safari la contaría entera para el filtro
    fy = recorte.scrollTop - ey;
    const fx = recorte.scrollLeft - ex;
    recorte.style.transform = fy || fx ? `translate(${fx}px, ${fy}px)` : '';
    for (const [f, real] of fijos) { f[3] = (real - (caja.top + f[2] - sy)) + 'px'; f[1].style.top = f[3]; }  // el teléfono de «La app», donde está de verdad
    for (const [p, r] of videos) {                     // el video que pasa por detrás: su franja, al día
      if (!cerca(r)) continue;
      const [a, b] = necesita(p, r);
      if (p.v.currentTime !== p.t || a < p.desde || b > p.hasta) capturar(p, r);
      seguirVideo(p);
    }
  };
  const pedirColocar = () => { if (!paso) paso = requestAnimationFrame(colocar); };
  addEventListener('scroll', pedirColocar, { passive: true });
  addEventListener('resize', () => { armar(); medirPagina(); lienzo.style.width = principal.clientWidth + 'px'; pedirMedida(); pedirColocar(); });
  if ('ResizeObserver' in window) { const ro = new ResizeObserver(pedirMedida); ro.observe(principal); ro.observe(lienzo); }
  const listo = () => {
    armar(); medirPagina();
    lienzo.style.width = principal.clientWidth + 'px';
    hastaSeccion(seccionEn(scrollY + caja.top) + 1);
    colocar();
    setTimeout(seguirCopiando, 60);
  };
  // en cuanto existe la página, sin esperar a que carguen videos y fotos (usuario: «si daba refresh iniciaba en negro solo con el
  // blur y hasta después agarraba el liquid glass»); cuando terminan de cargar las letras y las fotos, se vuelve a medir
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', listo, { once: true }); else listo();
  addEventListener('load', pedirMedida, { once: true });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(pedirMedida);
})();
