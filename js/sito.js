  function pad(n){ return String(n).padStart(2,'0'); }

  // Build tick marks for the scrubber
  const ticksWrap = document.getElementById('ticks');
  const TICK_COUNT = 60;
  for(let i=0;i<TICK_COUNT;i++){
    const t = document.createElement('div');
    t.className = 'tick' + (i % 5 === 0 ? ' major' : '');
    ticksWrap.appendChild(t);
  }

  // Scroll-driven scrubber (playhead + fill + timecode mapped to scroll depth)
  const fillEl = document.getElementById('scrubberFill');
  const playheadEl = document.getElementById('playhead');
  const scrubberCodeEl = document.getElementById('scrubberCode');
  const trackPadding = 20;

  function onScroll(){
    const scrollTop = window.scrollY;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const progress = docHeight > 0 ? Math.min(scrollTop / docHeight, 1) : 0;
    const trackWidth = document.querySelector('.scrubber-track').clientWidth - trackPadding * 2;

    fillEl.style.width = (progress * trackWidth) + 'px';
    playheadEl.style.left = (trackPadding + progress * trackWidth) + 'px';

    // Fake timecode representing "position in the reel", 00:00 to 00:59 minutes:seconds-ish
    const totalFrames = Math.floor(progress * (59*24 + 23));
    const mm = Math.floor(totalFrames / (60*24));
    const ss = Math.floor((totalFrames % (60*24)) / 24);
    const ff = totalFrames % 24;
    scrubberCodeEl.textContent = `00:${pad(mm)}:${pad(ss)}:${pad(ff)}`;
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  // =========================================================
  // HERO — "Fermo immagine. Poi tutto si muove."
  // Il nome parte stretto (fermo) e si allarga mentre scorri: è l'unica animazione automatica del sito.
  // La larghezza massima si calcola per non uscire mai dallo schermo.
  // =========================================================
  (function(){
    const h1 = document.querySelector('.hero-title');
    const hero = document.querySelector('.hero');
    if(!h1 || !hero) return;
    const names = [...h1.querySelectorAll('.hero-name')];
    const MIN = 62, FONT_MAX = 125;
    let maxS = 100, ticking = false;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const widest = () => Math.max(...names.map(n => n.getBoundingClientRect().width));
    function measure(){
      const avail = h1.clientWidth;
      h1.style.fontStretch = MIN + '%'; const w0 = widest();
      h1.style.fontStretch = FONT_MAX + '%'; const w1 = widest();
      const k = w1 > w0 ? (avail - w0) / (w1 - w0) : 1;
      maxS = Math.max(MIN, Math.min(FONT_MAX, MIN + (FONT_MAX - MIN) * k - 1));
      apply();
    }
    function apply(){
      ticking = false;
      if(reduce.matches){ h1.style.fontStretch = Math.min(100, maxS) + '%'; return; }
      const range = Math.max(220, hero.offsetHeight * 0.36);
      const t = Math.max(0, Math.min(1, window.scrollY / range));
      const e = 1 - Math.pow(1 - t, 2);
      h1.style.fontStretch = (MIN + (maxS - MIN) * e).toFixed(2) + '%';
    }
    window.addEventListener('scroll', () => { if(!ticking){ ticking = true; requestAnimationFrame(apply); } }, { passive: true });
    window.addEventListener('resize', measure);
    if(document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
    measure();
  })();

  // timeline: l'etichetta mostra il capitolo (la sezione) in cui ti trovi
  (function(){
    const label = document.getElementById('scrubberLabel');
    if(!label) return;
    const CH = [['top','Inizio'],['work','Progetti'],['about','Chi sono'],['services','Servizi'],['process','Come lavoro'],['contact','Contatti']];
    function update(){
      const proj = document.querySelector('#page-project.active .project-title');
      if(proj){ label.textContent = proj.textContent; return; }
      let cur = CH[0][1];
      for(const [id, name] of CH){
        const el = document.getElementById(id);
        if(el && el.getBoundingClientRect().top <= window.innerHeight * 0.45) cur = name;
      }
      if(label.textContent !== cur) label.textContent = cur;
    }
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('hashchange', () => setTimeout(update, 50));
    update();
  })();

  // Reveal on scroll (reusable — also applied to dynamically injected project pages)
  const io = new IntersectionObserver((entries)=>{
    entries.forEach(entry=>{
      if(entry.isIntersecting){
        entry.target.classList.add('in');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  function initReveals(container){
    container.querySelectorAll('.reveal:not(.observed)').forEach(el=>{
      el.classList.add('observed');
      io.observe(el);
    });
  }
  initReveals(document);

  document.addEventListener('click', e => {
    const b = e.target.closest('.vid-facade');
    if(!b || e.target.closest('a')) return;
    const f = document.createElement('iframe');
    f.src = b.dataset.src; f.title = 'Video su ' + b.dataset.host;
    f.allow = 'autoplay; fullscreen; picture-in-picture'; f.allowFullscreen = true;
    b.replaceWith(f);
  });

  // ---------- PASSAGGIO TRA HOME E PROGETTI ----------
  // ogni progetto è una pagina vera; il cerchio si chiude qui e si riapre nella pagina che arriva
  (function(){
    const overlay = document.getElementById('transitionOverlay'), root = document.documentElement;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const store = (k, v) => { try{ v === null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); }catch(e){} };
    const read = k => { try{ return sessionStorage.getItem(k); }catch(e){ return null; } };
    const circle = (r, x, y) => ({ clipPath: `circle(${r}% at ${x}% ${y}%)` });
    const opts = { duration: 600, easing: 'cubic-bezier(.16,.8,.24,1)', fill: 'forwards' };
    const isHome = !!document.getElementById('page-home');

    // "Torna al portfolio": stesso punto di prima, oppure i Progetti se si è arrivati da un link diretto
    if(isHome && read('homeBack')){
      store('homeBack', null);
      const y = read('homeY');
      if(y !== null) window.scrollTo({ top: +y, behavior: 'instant' });
      else document.getElementById('work').scrollIntoView({ behavior: 'instant' });
    }

    if(root.classList.contains('iris')){
      const [x, y] = (read('iris') || '50,50').split(',');
      store('iris', null);
      overlay.animate([circle(150, x, y), circle(0, x, y)], opts);
      root.classList.remove('iris');
    }

    document.addEventListener('click', e => {
      const a = e.target.closest('a[data-iris]');
      if(!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if(isHome) store('homeY', Math.round(window.scrollY));
      if(a.dataset.iris === 'home') store('homeBack', '1');
      if(reduce.matches) return;
      e.preventDefault();
      const r = a.getBoundingClientRect();
      const clamp = n => Math.max(0, Math.min(100, n)).toFixed(1);
      const x = clamp((r.left + r.width / 2) / window.innerWidth * 100), y = clamp((r.top + r.height / 2) / window.innerHeight * 100);
      overlay.style.pointerEvents = 'all';
      overlay.animate([circle(0, x, y), circle(150, x, y)], opts).onfinish = () => { store('iris', x + ',' + y); location.href = a.href; };
    });
    // tasto indietro: la pagina torna com'era, senza il cerchio chiuso
    window.addEventListener('pageshow', e => {
      if(!e.persisted) return;
      overlay.getAnimations().forEach(a => a.cancel());
      overlay.style.pointerEvents = '';
      store('iris', null); store('homeBack', null);
    });
  })();

  // colonna di testo del progetto: se non entra nello schermo si ferma quando ne è visibile la fine
  (function(){
    const el = document.querySelector('#page-project .split-text');
    if(!el) return;
    const fit = () => {
      const bar = document.querySelector('.timeline-scrubber').offsetHeight;
      el.style.setProperty('--split-top', Math.min(84, window.innerHeight - bar - el.offsetHeight) + 'px');
    };
    window.addEventListener('resize', fit);
    if(document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    fit();
  })();

  // =========================================================
  // ANIMAZIONI EXTRA
  // =========================================================
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 2) Fasce scorrevoli: costruite da data-words
  document.querySelectorAll('.pills-track').forEach(track=>{
    const words = track.dataset.words.split('|'), off = +track.dataset.off || 0, kinds = ['f','o','k'];
    const list = words.concat(words);
    const set = list.map((w,i)=> `<span class="pill ${kinds[(i+off)%3]}">${w}</span>`).join('');
    track.innerHTML = `<div class="pills-set">${set}</div><div class="pills-set">${set}</div>`;
  });
  document.querySelectorAll('.band-track').forEach(track=>{
    const words = track.dataset.words.split('|');
    const star = '<svg viewBox="0 0 24 24"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7" stroke="currentColor" stroke-width="3" stroke-linecap="round" fill="none"/></svg>';
    const list = words.concat(words);
    const set = list.map((w,i)=> `<span class="${i%2 ? 'outline' : ''}">${w}</span>${star}`).join('');
    track.innerHTML = `<div class="band-set">${set}</div><div class="band-set">${set}</div>`;
  });

  // header: fondo solo dopo lo scroll
  (function(){
    var h = document.querySelector('header.site-nav');
    if(!h) return;
    function f(){ h.classList.toggle('scrolled', window.scrollY > 40); }
    window.addEventListener('scroll', f, { passive: true });
    f();
  })();

  // =========================================================
  // LAVORI RECENTI — scorrimento con filtro Graphic design / Motion
  // Le schede sono scritte in index.html da strumenti/genera.js
  // =========================================================
  (function(){
    const rail = document.getElementById('wkRail');
    if(!rail) return;
    const cards = [...rail.querySelectorAll('.wk-slide')];
    const inCat = (el, f) => f === 'all' || el.dataset.type === f || el.dataset.type === 'both';
    const prev = document.getElementById('wkPrev'), next = document.getElementById('wkNext');
    const bar = document.getElementById('wkBar'), counter = document.getElementById('wkCounter');
    const two = n => String(n).padStart(2, '0');
    let slides = [];

    function render(filter){
      slides = cards.filter(el => inCat(el, filter));
      slides.forEach((el, n) => { el.style.setProperty('--n', n); el.classList.add('enter'); });
      rail.replaceChildren(...slides);
      rail.scrollLeft = 0;
      update();
    }

    function step(){ return slides.length > 1 ? slides[1].offsetLeft - slides[0].offsetLeft : rail.clientWidth; }
    function update(){
      const max = Math.max(0, rail.scrollWidth - rail.clientWidth);
      const i = slides.length ? Math.min(slides.length - 1, Math.round(rail.scrollLeft / step())) : 0;
      counter.textContent = `${two(i + 1)} / ${two(slides.length)}`;
      const w = slides.length ? Math.min(100, 100 / slides.length) : 100;
      bar.style.width = w + '%';
      bar.style.left = (max > 0 ? (rail.scrollLeft / max) * (100 - w) : 0) + '%';
      prev.disabled = rail.scrollLeft < 4;
      next.disabled = rail.scrollLeft > max - 4;
    }

    rail.addEventListener('scroll', () => requestAnimationFrame(update), { passive:true });
    prev.addEventListener('click', () => rail.scrollBy({ left:-step(), behavior:'smooth' }));
    next.addEventListener('click', () => rail.scrollBy({ left: step(), behavior:'smooth' }));
    rail.addEventListener('keydown', e => {
      if(e.key === 'ArrowRight'){ e.preventDefault(); next.click(); }
      if(e.key === 'ArrowLeft'){ e.preventDefault(); prev.click(); }
    });
    window.addEventListener('resize', update);

    document.getElementById('wk-n-all').textContent = cards.length;
    document.getElementById('wk-n-static').textContent = cards.filter(el => inCat(el, 'static')).length;
    document.getElementById('wk-n-motion').textContent = cards.filter(el => inCat(el, 'motion')).length;
    document.querySelectorAll('.wk-chip').forEach(ch => ch.addEventListener('click', () => {
      document.querySelectorAll('.wk-chip').forEach(c => c.setAttribute('aria-pressed', String(c === ch)));
      render(ch.dataset.f);
    }));
    slides = cards;
    update();
  })();

  // =========================================================
  // CLIENTI — loghi bianchi in scorrimento
  //  logo: SVG bianco alto 400 in img/clienti; w: larghezza del file; h: altezza sullo schermo, per bilanciare i loghi tra loro
  // =========================================================
  (function(){
    if(!document.getElementById('clientsTrack')) return;
    const CLIENTS = [
      { name:'Universal Music Italia', logo:'universal.svg', w:838, h:92 },
      { name:'Roccia Music', logo:'roccia-music.svg', w:344, h:100 },
      { name:'Generali', logo:'generali.svg', w:494, h:92 },
      { name:'Island Music Italia', logo:'island-records.svg', w:324, h:100 },
      { name:'Azimut', logo:'azimut.svg', w:1182, h:58 }
    ];
    const item = c => `<li><img src="img/clienti/${c.logo}" alt="${c.name}" width="${c.w}" height="400" style="--h:${c.h}"></li>`;
    const list = CLIENTS.map(item).join('');
    document.getElementById('clientsTrack').innerHTML =
      `<ul class="clients-set">${list}</ul><ul class="clients-set" aria-hidden="true">${list}</ul>`;
    const box = document.getElementById('clients'), btn = document.getElementById('clientsPause');
    btn.addEventListener('click', () => { btn.textContent = box.classList.toggle('paused') ? 'Riprendi' : 'Pausa'; });
  })();

  // menu su telefono
  (function(){
    const h = document.querySelector('header.site-nav'), btn = document.getElementById('navToggle');
    if(!h || !btn) return;
    const set = open => { h.classList.toggle('menu-open', open); btn.setAttribute('aria-expanded', String(open)); btn.textContent = open ? 'Chiudi' : 'Menu'; };
    btn.addEventListener('click', () => set(!h.classList.contains('menu-open')));
    document.querySelectorAll('#siteLinks a').forEach(a => a.addEventListener('click', () => set(false)));
    document.addEventListener('keydown', e => { if(e.key === 'Escape' && h.classList.contains('menu-open')){ set(false); btn.focus(); } });
    window.addEventListener('scroll', () => { if(window.scrollY <= 40 && h.classList.contains('menu-open')) set(false); }, { passive:true });
  })();

  // torna su
  (function(){
    const b = document.getElementById('toTop'); if(!b) return;
    const upd = () => { b.hidden = window.scrollY < window.innerHeight * 0.8; };
    b.addEventListener('click', () => {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      history.replaceState(null, '', location.pathname + location.search);
      window.scrollTo({ top:0, behavior: reduce ? 'auto' : 'smooth' });
      document.querySelector('.logo-mark')?.focus({ preventScroll:true });
    });
    window.addEventListener('scroll', upd, { passive:true }); upd();
  })();

  // tema chiaro / scuro: parte dal telefono, il pulsante permette di cambiare
  (function(){
    const root = document.documentElement, btn = document.getElementById('themeToggle');
    const apply = (t, save) => {
      root.setAttribute('data-theme', t);
      if(btn) btn.setAttribute('aria-label', t === 'dark' ? 'Passa al tema chiaro' : 'Passa al tema scuro');
      if(save){ try{ localStorage.setItem('theme', t); }catch(e){} }
    };
    apply(root.getAttribute('data-theme') || 'light', false);
    if(btn) btn.addEventListener('click', ()=> apply(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark', true));
    if(window.matchMedia){
      const mq = matchMedia('(prefers-color-scheme: dark)');
      const onChange = e => { let saved = null; try{ saved = localStorage.getItem('theme'); }catch(_){} if(!saved) apply(e.matches ? 'dark' : 'light', false); };
      if(mq.addEventListener) mq.addEventListener('change', onChange);
    }
  })();
