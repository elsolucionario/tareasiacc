(() => {
  const normalize = value => value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const match = (haystack, query) => normalize(query).split(/\s+/).filter(Boolean).every(word => haystack.includes(word));
  const params = new URLSearchParams(location.search);
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isTyping = el => el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

  // Aviso breve
  const toastEl = document.querySelector('[data-toast]');
  let toastTimer;
  const toast = text => {
    if (!toastEl) return;
    toastEl.textContent = text;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 2600);
  };

  // Menú móvil
  const menu = document.querySelector('.menu-toggle');
  const nav = document.querySelector('#main-nav');
  menu?.addEventListener('click', () => {
    const open = menu.getAttribute('aria-expanded') !== 'true';
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
    nav.classList.toggle('is-open', open);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu?.getAttribute('aria-expanded') === 'true') { menu.click(); menu.focus(); }
  });

  // Carrusel automático con las portadas de todos los PDF
  document.querySelectorAll('[data-coverflow]').forEach(flow => {
    const items = [...flow.querySelectorAll('.cover-item')];
    const n = items.length;
    if (n < 2) return;
    const stage = flow.querySelector('[data-cf-stage]');
    const title = flow.querySelector('[data-cf-title]');
    const meta = flow.querySelector('[data-cf-meta]');
    const pill = flow.querySelector('[data-cf-pill]');
    const kind = flow.querySelector('[data-cf-kind]');
    const counter = flow.querySelector('[data-cf-index]');
    const toggle = flow.querySelector('[data-cf-toggle]');
    const interval = 3200;
    flow.style.setProperty('--cf-time', `${interval}ms`);
    const pad = v => String(v).padStart(2, '0');
    const lastK = items.map(el => Number(el.style.getPropertyValue('--k')) || 0);
    let index = 0;
    let timer = null;
    let playing = !reduceMotion;
    let paused = false;
    const render = () => {
      items.forEach((el, i) => {
        let k = (i - index) % n;
        if (k < 0) k += n;
        if (k > n / 2) k -= n;
        const d = Math.abs(k);
        el.classList.toggle('is-jump', Math.abs(k - lastK[i]) > 1);
        lastK[i] = k;
        el.style.setProperty('--k', k);
        el.style.setProperty('--d', d);
        el.classList.toggle('is-far', d > 3);
        el.classList.toggle('is-active', d === 0);
        if (d) { el.setAttribute('tabindex', '-1'); el.setAttribute('aria-hidden', 'true'); }
        else { el.removeAttribute('tabindex'); el.removeAttribute('aria-hidden'); }
      });
      requestAnimationFrame(() => requestAnimationFrame(() => items.forEach(el => el.classList.remove('is-jump'))));
      const current = items[index].dataset;
      title.textContent = current.title;
      meta.textContent = current.meta;
      pill.textContent = current.instName;
      pill.className = `pill pill-${current.inst}`;
      if (kind) kind.textContent = current.kind;
      if (counter) counter.textContent = pad(index + 1);
    };
    const restart = () => {
      clearTimeout(timer);
      flow.classList.remove('is-playing');
      void flow.offsetWidth; // reinicia la barra de progreso
      if (playing && !paused && !document.hidden) {
        flow.classList.add('is-playing');
        timer = setTimeout(() => go(index + 1), interval);
      }
    };
    const go = next => { index = (next + n) % n; render(); restart(); };
    const setPlaying = value => {
      playing = value;
      if (!toggle) { restart(); return; }
      toggle.setAttribute('aria-label', playing ? 'Pausar el carrusel' : 'Reproducir el carrusel');
      toggle.innerHTML = playing
        ? '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>'
        : '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="m7 4 13 8-13 8Z"/></svg>';
      restart();
    };
    items.forEach((el, i) => el.addEventListener('click', event => { if (i !== index) { event.preventDefault(); go(i); } }));
    flow.querySelector('[data-cf-prev]')?.addEventListener('click', () => go(index - 1));
    flow.querySelector('[data-cf-next]')?.addEventListener('click', () => go(index + 1));
    toggle?.addEventListener('click', () => setPlaying(!playing));
    // Se detiene mientras el mouse está sobre una portada, para poder hacer clic con calma.
    stage.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') { paused = true; restart(); } });
    stage.addEventListener('pointerleave', event => { if (event.pointerType === 'mouse') { paused = false; restart(); } });
    flow.addEventListener('keydown', event => {
      if (event.key === 'ArrowLeft') { event.preventDefault(); go(index - 1); }
      if (event.key === 'ArrowRight') { event.preventDefault(); go(index + 1); }
    });
    let startX = null;
    stage.addEventListener('pointerdown', event => { if (event.pointerType !== 'mouse') startX = event.clientX; });
    stage.addEventListener('pointerup', event => {
      if (startX === null) return;
      const dx = event.clientX - startX;
      startX = null;
      if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
    });
    // No gasta recursos cuando la portada no está a la vista.
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => { paused = !entry.isIntersecting; restart(); }).observe(stage);
    }
    document.addEventListener('visibilitychange', restart);
    setPlaying(playing);
  });

  // Portada: pestañas de ramos IACC (un carril visible a la vez).
  document.querySelectorAll('[data-course-tabs]').forEach(block => {
    const tabs = [...block.querySelectorAll('[data-course-tab]')];
    const select = (tab, focus = false) => {
      tabs.forEach(t => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
      });
      if (focus) tab.focus();
      tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      dispatchEvent(new Event('resize')); // recalcula las flechas del carril recién mostrado
    };
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => select(tab));
      tab.addEventListener('keydown', e => {
        const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (k) { e.preventDefault(); select(tabs[(i + k + tabs.length) % tabs.length], true); }
      });
    });
  });

  // Carriles horizontales (tarjetas y galería). Los de la portada avanzan solos.
  const pauseSvg = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>';
  const playSvg = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="m7 4 13 8-13 8Z"/></svg>';
  document.querySelectorAll('[data-rail]').forEach(rail => {
    const scope = rail.closest('.rail-block, .gallery-section') || rail.parentElement;
    const prev = scope.querySelector('[data-rail-prev]');
    const next = scope.querySelector('[data-rail-next]');
    const toggle = scope.querySelector('[data-rail-toggle]');
    const behavior = reduceMotion ? 'auto' : 'smooth';
    const step = () => Math.max(rail.clientWidth * 0.8, 240);
    const atEnd = () => rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 4;
    const update = () => {
      if (prev) prev.disabled = rail.scrollLeft <= 4;
      if (next) next.disabled = atEnd();
    };
    let looping = false;
    let manual = () => {};
    prev?.addEventListener('click', () => { if (looping) return manual(-1); rail.scrollBy({ left: -step(), behavior }); });
    next?.addEventListener('click', () => { if (looping) return manual(1); rail.scrollBy({ left: step(), behavior }); });
    rail.addEventListener('scroll', () => { if (!looping) update(); }, { passive: true });
    addEventListener('resize', () => { if (!looping) update(); });
    update();

    // Carriles de la portada: deslizamiento continuo en bucle (eje X).
    const originals = [...rail.children];
    if (!rail.hasAttribute('data-autoplay') || reduceMotion || originals.length < 3) { toggle?.remove(); return; }
    const gap = () => parseFloat(getComputedStyle(rail).columnGap) || 0;
    const cardStep = () => originals[0].getBoundingClientRect().width + gap();
    const clones = [];
    const addCopies = () => {
      // Copias solo visuales de las tarjetas para que el carrusel nunca se quede vacío al dar la vuelta.
      do {
        originals.forEach(el => {
          const copy = el.cloneNode(true);
          copy.classList.add('is-copy');
          copy.setAttribute('aria-hidden', 'true');
          copy.querySelectorAll('a, button').forEach(link => { link.tabIndex = -1; });
          rail.append(copy);
          clones.push(copy);
        });
      } while (rail.scrollWidth < setWidth() + rail.clientWidth + cardStep() + 8 && clones.length < originals.length * 12);
    };
    const setWidth = () => clones.length ? clones[0].offsetLeft - originals[0].offsetLeft : rail.scrollWidth;
    addCopies();
    looping = true;
    rail.classList.add('is-marquee');
    if (prev) prev.disabled = false;
    if (next) next.disabled = false;

    let playing = true;
    let hold = false;
    let rest = false;
    let visible = true; // el IntersectionObserver lo corrige al instante; así nunca queda detenido si no responde
    let raf = 0;
    let last = 0;
    let pos = 0;
    let restTimer = 0;
    const speed = () => (innerWidth < 640 ? 30 : 42); // píxeles por segundo
    const normalize = () => {
      const width = setWidth();
      pos = rail.scrollLeft % width;
      rail.scrollLeft = pos;
      return width;
    };
    const frame = now => {
      const dt = last ? Math.min(now - last, 64) : 16;
      last = now;
      const width = setWidth();
      pos += speed() * dt / 1000;
      if (pos >= width) pos -= width;
      rail.scrollLeft = pos;
      raf = requestAnimationFrame(frame);
    };
    const schedule = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
      if (playing && !hold && !rest && visible && !document.hidden) {
        normalize();
        raf = requestAnimationFrame(frame);
      }
    };
    const pauseFor = ms => {
      rest = true;
      clearTimeout(restTimer);
      schedule();
      restTimer = setTimeout(() => { rest = false; schedule(); }, ms);
    };
    manual = dir => {
      pauseFor(3500);
      const width = normalize();
      const move = cardStep();
      if (dir < 0 && rail.scrollLeft < move) rail.scrollLeft += width;
      rail.scrollTo({ left: rail.scrollLeft + dir * move, behavior: 'smooth' });
    };
    const setPlaying = value => {
      playing = value;
      if (toggle) {
        toggle.innerHTML = playing ? pauseSvg : playSvg;
        toggle.setAttribute('aria-label', playing ? 'Pausar el carrusel' : 'Reproducir el carrusel');
      }
      schedule();
    };
    toggle?.addEventListener('click', () => setPlaying(!playing));
    rail.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') { hold = true; schedule(); } });
    rail.addEventListener('pointerleave', event => { if (event.pointerType === 'mouse') { hold = false; schedule(); } });
    rail.addEventListener('focusin', () => { hold = true; schedule(); });
    rail.addEventListener('focusout', event => { if (!rail.contains(event.relatedTarget)) { hold = false; schedule(); } });
    rail.addEventListener('touchstart', () => { hold = true; schedule(); }, { passive: true });
    rail.addEventListener('touchend', () => { hold = false; pauseFor(3000); }, { passive: true });
    rail.addEventListener('wheel', event => { if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) pauseFor(3000); }, { passive: true });
    addEventListener('resize', () => { if (rail.scrollWidth < setWidth() + rail.clientWidth + cardStep() + 8) addCopies(); });
    if ('IntersectionObserver' in window) new IntersectionObserver(entries => { visible = entries[entries.length - 1].isIntersecting; schedule(); }).observe(rail);
    document.addEventListener('visibilitychange', schedule);
    setPlaying(true);
  });

  // Imágenes ampliadas
  const dialog = document.querySelector('[data-lightbox-dialog]');
  if (dialog) {
    const img = dialog.querySelector('[data-lightbox-image]');
    document.querySelectorAll('[data-lightbox]').forEach(trigger => trigger.addEventListener('click', () => {
      img.src = trigger.dataset.lightbox;
      img.alt = trigger.dataset.alt || '';
      dialog.showModal();
    }));
    dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  }

  // Biblioteca: búsqueda y filtros
  const library = document.querySelector('[data-library]');
  if (library) {
    const search = library.querySelector('[data-library-search]');
    const filters = [...library.querySelectorAll('[data-filter]')];
    const documents = [...library.querySelectorAll('[data-document]')];
    const keys = { category: 'tipo', format: 'formato', institution: 'institucion', course: 'ramo', week: 'semana' };
    search.value = params.get('q') || '';
    filters.forEach(select => {
      const value = params.get(keys[select.dataset.filter]) || '';
      if ([...select.options].some(o => o.value === value)) select.value = value;
    });
    const update = () => {
      let count = 0;
      documents.forEach(card => {
        const visible = match(card.dataset.search, search.value) && filters.every(select => !select.value || card.dataset[select.dataset.filter] === select.value);
        card.hidden = !visible;
        count += visible ? 1 : 0;
      });
      library.querySelector('[data-result-count]').textContent = `${count} documento${count !== 1 ? 's' : ''}`;
      library.querySelector('[data-empty]').hidden = count > 0;
      const related = [...library.querySelectorAll('[data-related-course]')];
      related.forEach(link => { link.hidden = !normalize(search.value) || !match(link.dataset.search, search.value); });
      library.querySelector('[data-related-courses]').hidden = !related.some(link => !link.hidden);
      const query = new URLSearchParams();
      if (search.value) query.set('q', search.value);
      filters.forEach(select => { if (select.value) query.set(keys[select.dataset.filter], select.value); });
      history.replaceState(null, '', location.pathname + (query.size ? `?${query}` : ''));
    };
    search.addEventListener('input', update);
    filters.forEach(select => select.addEventListener('change', update));
    library.querySelector('[data-reset]').addEventListener('click', () => { search.value = ''; filters.forEach(select => { select.value = ''; }); update(); search.focus(); });
    update();
  }

  // Catálogo de ramos
  const catalog = document.querySelector('[data-course-catalog]');
  if (catalog) {
    const search = catalog.querySelector('[data-course-search]');
    const buttons = [...catalog.querySelectorAll('button[data-area]')];
    let area = buttons.some(button => button.dataset.area === params.get('area')) ? params.get('area') : '';
    search.value = params.get('q') || '';
    const update = () => {
      let count = 0;
      catalog.querySelectorAll('[data-course]').forEach(link => {
        link.hidden = !match(link.dataset.search, search.value) || Boolean(area && link.dataset.area !== area);
        count += link.hidden ? 0 : 1;
      });
      catalog.querySelectorAll('[data-course-group]').forEach(group => { group.hidden = ![...group.querySelectorAll('[data-course]')].some(link => !link.hidden); });
      buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.area === area)));
      catalog.querySelector('[data-course-count]').textContent = `${count} ramo${count !== 1 ? 's' : ''}`;
      catalog.querySelector('[data-course-empty]').hidden = count > 0;
      const query = new URLSearchParams();
      if (area) query.set('area', area);
      if (search.value) query.set('q', search.value);
      history.replaceState(null, '', location.pathname + (query.size ? `?${query}` : ''));
    };
    buttons.forEach(button => button.addEventListener('click', () => { area = button.dataset.area; update(); }));
    search.addEventListener('input', update);
    update();
  }

  // Visor del PDF tipo libro
  const reader = document.querySelector('[data-reader]');
  if (reader) {
    const book = reader.querySelector('[data-book]');
    const stage = reader.querySelector('[data-stage]');
    const leaves = [...reader.querySelectorAll('[data-leaf]')];
    const strip = reader.querySelector('[data-thumbs]');
    const thumbs = [...reader.querySelectorAll('[data-thumbs] [data-goto]')];
    const counter = reader.querySelector('[data-counter]');
    const prev = reader.querySelector('[data-prev]');
    const next = reader.querySelector('[data-next]');
    const fullscreenButton = reader.querySelector('[data-fullscreen]');
    const total = leaves.length;
    let page = 1;
    const isFull = () => document.fullscreenElement === reader || reader.classList.contains('is-fullscreen');
    const spreadMode = () => total > 1 && stage.clientWidth >= 820;
    // Portada sola; luego pares 2-3, 4-5…
    const spreadOf = p => (p === 1 ? [1] : [p % 2 === 0 ? p : p - 1, p % 2 === 0 ? p + 1 : p].filter(n => n <= total));
    const visiblePages = () => (spreadMode() ? spreadOf(page) : [page]);
    const render = () => {
      const visible = visiblePages();
      book.classList.toggle('is-spread', spreadMode());
      book.classList.toggle('is-pair', visible.length === 2);
      leaves.forEach((leaf, i) => {
        const n = i + 1;
        const on = visible.includes(n);
        leaf.classList.toggle('is-visible', on);
        leaf.classList.toggle('is-left', on && visible.length === 2 && n === visible[0]);
        leaf.classList.toggle('is-right', on && visible.length === 2 && n === visible[1]);
      });
      counter.textContent = visible.length === 2 ? `Páginas ${visible[0]}–${visible[1]} de ${total}` : `Página ${visible[0]} de ${total}`;
      prev.disabled = visible[0] <= 1;
      next.disabled = visible[visible.length - 1] >= total;
      thumbs.forEach(thumb => {
        const n = Number(thumb.dataset.goto);
        if (visible.includes(n)) thumb.setAttribute('aria-current', 'true'); else thumb.removeAttribute('aria-current');
      });
      // Mueve solo la tira de miniaturas (scrollIntoView también movía la página entera hacia el visor).
      const current = thumbs[visible[0] - 1];
      if (strip && current) {
        const box = strip.getBoundingClientRect();
        const item = current.getBoundingClientRect();
        const behavior = reduceMotion ? 'auto' : 'smooth';
        if (item.left < box.left) strip.scrollBy({ left: item.left - box.left - 12, behavior });
        else if (item.right > box.right) strip.scrollBy({ left: item.right - box.right + 12, behavior });
      }
      // Precarga la siguiente vista
      const ahead = spreadMode() ? spreadOf(Math.min(total, visible[visible.length - 1] + 1)) : [Math.min(total, page + 1)];
      ahead.forEach(n => { const img = leaves[n - 1]?.querySelector('img'); if (img) img.loading = 'eager'; });
    };
    const go = target => { page = Math.min(Math.max(1, target), total); render(); };
    const step = dir => {
      const visible = visiblePages();
      go(dir > 0 ? visible[visible.length - 1] + 1 : visible[0] - 1);
    };
    prev.addEventListener('click', () => step(-1));
    next.addEventListener('click', () => step(1));
    thumbs.forEach(thumb => thumb.addEventListener('click', () => go(Number(thumb.dataset.goto))));
    const toggleFull = () => {
      if (isFull()) {
        if (document.fullscreenElement) document.exitFullscreen(); else { reader.classList.remove('is-fullscreen'); document.body.style.overflow = ''; render(); }
      } else if (reader.requestFullscreen) {
        reader.requestFullscreen().catch(() => { reader.classList.add('is-fullscreen'); document.body.style.overflow = 'hidden'; render(); });
      } else {
        reader.classList.add('is-fullscreen'); document.body.style.overflow = 'hidden'; render();
      }
    };
    fullscreenButton?.addEventListener('click', toggleFull);
    leaves.forEach(leaf => leaf.addEventListener('click', toggleFull));
    document.addEventListener('fullscreenchange', () => {
      const label = fullscreenButton?.querySelector('span');
      if (label) label.textContent = isFull() ? 'Salir' : 'Ampliar';
      render();
    });
    document.addEventListener('keydown', event => {
      if (isTyping(document.activeElement) || event.altKey || event.ctrlKey || event.metaKey) return;
      const rect = reader.getBoundingClientRect();
      const inView = isFull() || (rect.top < innerHeight * 0.6 && rect.bottom > innerHeight * 0.3);
      if (!inView) return;
      if (event.key === 'ArrowRight') { step(1); event.preventDefault(); }
      if (event.key === 'ArrowLeft') { step(-1); event.preventDefault(); }
      if (event.key === 'Escape' && reader.classList.contains('is-fullscreen')) toggleFull();
    });
    let startX = null;
    stage.addEventListener('pointerdown', event => { if (event.pointerType !== 'mouse') startX = event.clientX; });
    stage.addEventListener('pointerup', event => {
      if (startX === null) return;
      const dx = event.clientX - startX;
      startX = null;
      if (Math.abs(dx) > 45) step(dx < 0 ? 1 : -1);
    });
    // En el celular la barra del navegador aparece y desaparece al hacer scroll (cambia solo el alto):
    // solo se vuelve a dibujar el visor si cambia el ancho.
    let resizeTimer;
    let lastWidth = innerWidth;
    addEventListener('resize', () => {
      if (innerWidth === lastWidth && !isFull()) return;
      lastWidth = innerWidth;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(render, 120);
    });
    reader.classList.add('is-ready');
    render();
  }

  // Transcripción desplegable
  document.querySelectorAll('[data-collapsible]').forEach(section => {
    const toggle = section.querySelector('[data-collapsible-toggle]');
    const body = section.querySelector('[data-collapsible-body]');
    if (body.scrollHeight <= body.clientHeight + 40) { section.classList.add('is-open'); toggle.hidden = true; return; }
    toggle.addEventListener('click', () => {
      const open = !section.classList.contains('is-open');
      section.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.textContent = open ? 'Mostrar menos' : 'Mostrar todo el contenido';
      if (!open) section.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  });

  // Copiar enlace
  document.querySelectorAll('[data-copy]').forEach(button => button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      toast('Enlace copiado');
    } catch {
      prompt('Copia este enlace:', button.dataset.copy);
    }
  }));

  // Formulario de contacto → WhatsApp
  const contact = document.querySelector('[data-contact-form]');
  contact?.addEventListener('submit', event => {
    event.preventDefault();
    if (!contact.reportValidity()) return;
    const data = new FormData(contact);
    const message = [
      'Hola, vengo de Tareas IACC y quiero pedir mi solucionario.',
      `País: ${data.get('pais')}`,
      `Institución: ${data.get('institucion')}`,
      `Ramo: ${data.get('ramo')}`,
      data.get('semana') && `Semana o unidad: ${data.get('semana')}`,
      data.get('fecha') && `Fecha de entrega: ${data.get('fecha')}`,
      data.get('consulta') && `Consulta: ${data.get('consulta')}`,
    ].filter(Boolean).join('\n');
    window.open(`${contact.action}?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
  });
  // Barra lateral de la ficha: si es más alta que la pantalla, se fija por abajo para que siempre se vea completa.
  const sidebar = document.querySelector('.doc-sidebar');
  if (sidebar && 'ResizeObserver' in window) {
    new ResizeObserver(() => sidebar.style.setProperty('--sb-h', `${sidebar.offsetHeight}px`)).observe(sidebar);
  }

  // Vistas de cada PDF: la ficha suma 1 por sesión; las tarjetas solo leen el número (y no muestran "0 vistas").
  // Contador gratuito abacus.jasoncameron.dev: permite 30 consultas cada 10 s por persona, así que se piden de a
  // pocas, solo las de tarjetas que están a la vista, y se guardan 10 minutos. En localhost se usa un espacio de prueba.
  const viewsApi = document.body.dataset.viewsApi;
  const isLocal = /^(localhost|127\.|10\.|192\.168\.|\[::1\])/.test(location.hostname);
  const viewsNs = document.body.dataset.viewsNs && `${document.body.dataset.viewsNs}${isLocal ? '-prueba' : ''}`;
  if (viewsApi && viewsNs && window.fetch) {
    const known = {};
    const pending = {};
    const queue = [];
    let sent = [];
    const cache = (key, n) => {
      try {
        const slot = `vistas:${viewsNs}:${key}`;
        if (n === undefined) {
          const saved = JSON.parse(localStorage.getItem(slot));
          return saved && Date.now() - saved.t < 600000 ? saved.n : null;
        }
        localStorage.setItem(slot, JSON.stringify({ n, t: Date.now() }));
      } catch { /* sin almacenamiento */ }
      return null;
    };
    const dispatch = () => {
      const now = Date.now();
      sent = sent.filter(t => now - t < 10000);
      while (queue.length && sent.length < 24) { sent.push(now); queue.shift()(); }
      if (queue.length) setTimeout(dispatch, 10050 - (now - sent[0]));
    };
    const ask = (action, key) => new Promise(done => {
      queue.push(() => fetch(`${viewsApi}/${action}/${viewsNs}/${key}`)
        .then(r => r.status === 404 ? { value: 0 } : r.ok ? r.json() : null)
        .then(data => { const n = Number(data?.value); done(data && Number.isFinite(n) ? n : null); }, () => done(null)));
      dispatch();
    });
    const paint = (key, n) => {
      known[key] = n;
      document.querySelectorAll(`[data-views="${key}"]`).forEach(el => {
        el.querySelector('.views-n').textContent = n.toLocaleString('es-CL');
        el.querySelector('.views-txt').textContent = n === 1 ? 'vista' : 'vistas';
        el.hidden = n < 1;
      });
    };
    const read = key => {
      if (key in known) return;
      const saved = cache(key);
      if (saved !== null) { paint(key, saved); return; }
      pending[key] ||= ask('get', key).then(n => { if (n !== null) { paint(key, n); cache(key, n); } });
    };
    const count = key => {
      const mark = `visto:${viewsNs}:${key}`;
      try { if (sessionStorage.getItem(mark)) { read(key); return; } } catch { /* sigue */ }
      pending[key] = ask('hit', key).then(n => {
        if (n === null) return;
        paint(key, n);
        cache(key, n);
        try { sessionStorage.setItem(mark, '1'); } catch { /* sin almacenamiento */ }
      });
    };
    document.querySelectorAll('[data-views][data-count]').forEach(el => count(el.dataset.views));
    const toRead = [...document.querySelectorAll('[data-views]:not([data-count])')];
    if ('IntersectionObserver' in window) {
      // Se vigila la tarjeta (el contador está oculto hasta tener número, y lo oculto nunca "se ve").
      const watcher = new IntersectionObserver(entries => entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        watcher.unobserve(entry.target);
        read(entry.target.querySelector('[data-views]').dataset.views);
      }), { rootMargin: '200px' });
      toRead.forEach(el => watcher.observe(el.closest('.doc-card') || el.parentNode));
    } else {
      toRead.forEach(el => read(el.dataset.views));
    }
  }

  // Ficha: al abrirla, el visor del PDF (o la imagen) queda como vista principal; arriba siguen el título y los datos.
  // No se mueve al volver atrás ni si el enlace trae un #ancla.
  const stage = document.querySelector('[data-reader], .image-stage');
  const navType = performance.getEntriesByType?.('navigation')[0]?.type;
  if (stage && !location.hash && scrollY < 40 && navType !== 'back_forward') {
    const header = document.querySelector('.site-header');
    const target = () => Math.max(0, Math.round(stage.getBoundingClientRect().top + scrollY - (header?.offsetHeight || 0)));
    const jump = top => {
      const page = document.documentElement;
      const previous = page.style.scrollBehavior;
      page.style.scrollBehavior = 'auto';
      scrollTo(0, top);
      page.style.scrollBehavior = previous;
    };
    let placed = target();
    jump(placed);
    // Si las fuentes cambian la altura del título, se corrige mientras la persona no haya movido la página.
    addEventListener('load', () => { if (Math.abs(scrollY - placed) < 4) { placed = target(); jump(placed); } }, { once: true });
  }
})();
