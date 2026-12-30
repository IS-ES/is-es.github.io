// IS&ES website. Without JavaScript the page lists every service and credential, with native disclosure controls.
(() => {
  const $ = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const root = document.documentElement;

  // A copied link should open the displayed case or service.
  // Browsing options should not add dozens of entries to Back history.
  function remember(item) {
    const hash = '#' + item.id;
    if (location.hash === hash) return;
    try { history.replaceState(history.state, '', hash); }
    catch { /* Local preview hosts may restrict access to navigation history. */ }
  }

  // Menu
  const burger = $('#burger'), nav = $('#nav');
  const setMenu = open => {
    burger.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('open', open);
  };
  burger.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('open')) {
      setMenu(false);
      burger.focus();
    }
  });
  for (const event of ['click', 'focusin']) {
    document.addEventListener(event, e => {
      if (burger.contains(e.target)) return;
      if (!nav.contains(e.target) || event === 'click') setMenu(false);
    });
  }

  // Mark the section in view without changing the URL during scrolling.
  const links = all('#nav a');
  const sections = links.map(link => $(link.hash));
  let scheduled = false;
  function markSection() {
    const active = sections.findIndex(section => {
      const rect = section.getBoundingClientRect();
      const y = Math.min(innerHeight * 0.35, 220);
      return rect.top <= y && rect.bottom > y;
    });
    links.forEach((link, i) => {
      if (active === i) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    scheduled = false;
  }
  function requestMark() {
    if (!scheduled) requestAnimationFrame(markSection);
    scheduled = true;
  }
  window.addEventListener('scroll', requestMark, {passive:true});
  window.addEventListener('resize', requestMark);
  document.addEventListener('toggle', requestMark, true);
  requestMark();

  // Details marked "m" are open on wide screens and folded on phones.
  const phone = matchMedia('(max-width: 740px)'), tablet = matchMedia('(max-width: 920px)');
  const fold = () => all('details.m').forEach(d => {
    const inPhase = !!d.closest('.phases');
    d.open = inPhase ? !tablet.matches : (!phone.matches || d.classList.contains('keep'));
  });
  fold();
  phone.addEventListener('change', fold);
  tablet.addEventListener('change', () => { setMenu(false); fold(); });

  // Services
  const tabs = all('[role=tab]'), services = all('.pane'), menu = $('#service-select');
  function service(index, save = true) {
    if (save) remember(services[index]);
    menu.selectedIndex = index;
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
      services[i].hidden = i !== index;
    });
  }
  tabs.forEach((tab, i) => {
    menu.add(new Option(tab.dataset.compact || tab.textContent.trim(), i));
    tab.addEventListener('click', () => service(i));
    tab.addEventListener('keydown', e => {
      const n = tabs.length;
      const j = {Home: 0, End: n - 1, ArrowRight: (i + 1) % n, ArrowDown: (i + 1) % n,
        ArrowUp: (i + n - 1) % n, ArrowLeft: (i + n - 1) % n}[e.key];
      if (typeof j !== 'number') return;
      e.preventDefault();
      service(j);
      tabs[j].focus();
    });
  });
  menu.addEventListener('change', () => service(menu.selectedIndex));
  service(0, false);

  // Credentials
  const cases = all('.cred'), tiles = all('#tiles button');
  const sector = $('#sector'), picker = $('#picker'), viewer = $('#viewer'), count = $('#count');
  const index = $('.tile-index');
  [...new Set(cases.map(c => c.dataset.sector))].forEach(s => sector.add(new Option(s, s)));
  let list = cases;
  function display(i, jump = false, save = true) {
    const pos = (i + list.length) % list.length;
    const selected = list[pos];
    if (save) remember(selected);
    picker.selectedIndex = pos;
    cases.forEach((c, n) => {
      c.hidden = c !== selected;
      tiles[n].setAttribute('aria-current', String(c === selected));
    });
    count.textContent = (pos + 1) + ' of ' + list.length;
    $('#current-case').textContent = count.textContent + '. ' + selected.querySelector('h3').textContent;
    if (jump) {
      index.open = false;
      picker.focus({preventScroll:true});
      viewer.scrollIntoView({block: 'start'});
    }
  }
  function filter(value, target, save = true) {
    sector.value = value;
    list = cases.filter(c => value === 'all' || c.dataset.sector === value);
    picker.replaceChildren(...list.map(c => new Option(c.dataset.name, c.id)));
    tiles.forEach((t, i) => t.hidden = !list.includes(cases[i]));
    $('#next').disabled = $('#prev').disabled = list.length < 2;
    display(target ? list.indexOf(target) : 0, !!target, save);
  }
  sector.addEventListener('change', () => filter(sector.value));
  picker.addEventListener('change', () => display(picker.selectedIndex));
  $('#prev').addEventListener('click', () => display(picker.selectedIndex - 1));
  $('#next').addEventListener('click', () => display(picker.selectedIndex + 1));
  tiles.forEach(t => t.addEventListener('click', () =>
    display(list.findIndex(c => c.id === 'c-' + t.dataset.k), true)));
  filter('all', null, false);
  // Ribbons and the approach line are drawn once, when they come into view. Nothing is hidden without this.
  if ('IntersectionObserver' in window) {
    root.classList.add('io');
    const seen = new IntersectionObserver(entries => entries.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      seen.unobserve(e.target);
    }), {threshold: .15});
    all('.draw, .phases').forEach(el => seen.observe(el));
  }
  // The opening rolls slowly through every credential: the client, what we did and a link to it.
  // It waits while the pointer or keyboard focus is on it, when it is out of view and when its pause button is pressed.
  // Under reduced motion it stands still and is turned by hand.
  const reel = $('#reel');
  if (reel) {
    const art = reel.querySelector('.reel-art'), items = reel.querySelector('.reel-items');
    const ribbons = art.querySelector('.ribbons'), arrow = items.querySelector('svg');
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const el = (tag, cls, text) => {
      const node = document.createElement(tag);
      if (cls) node.className = cls;
      if (text) node.textContent = text;
      return node;
    };
    const glyph = (cls, d) => {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('aria-hidden', 'true');
      if (cls) svg.setAttribute('class', cls);
      path.setAttribute('d', d);
      svg.append(path);
      return svg;
    };
    const first = Math.max(0, cases.findIndex(c => c.id === 'c-dmt'));
    const order = cases.slice(first).concat(cases.slice(0, first));
    const slides = order.map(c => {
      const a = el('a', 'hero-caption'), text = el('span'), small = el('small');
      a.href = '#' + c.id;
      small.append(el('em', '', 'Client'), c.dataset.client);
      text.append(small, el('strong', '', c.querySelector('.result p:not(.key)').textContent));
      a.append(text, arrow.cloneNode(true));
      return a;
    });
    const logos = order.map(() => el('span', 'reel-logo'));
    const load = i => {
      if (logos[i].firstChild) return;
      const logo = order[i].querySelector('.chip').firstElementChild.cloneNode(true);
      logo.removeAttribute('loading');
      if (logo.dataset && logo.dataset.tile) { logo.src = logo.dataset.tile; logo.removeAttribute('width'); logo.removeAttribute('height'); }
      logos[i].append(logo);
    };
    const button = (cls, label, ...icons) => {
      const b = el('button', cls);
      b.type = 'button';
      b.setAttribute('aria-label', label);
      b.append(...icons);
      return b;
    };
    const prev = button('reel-prev', 'Previous credential', glyph('', 'M14 6l-6 6 6 6'));
    const play = button('reel-play', 'Pause the rolling credentials',
      glyph('i-pause', 'M9 6v12M15 6v12'), glyph('i-play', 'M9 6l9 6-9 6z'));
    const next = button('reel-next', 'Next credential', glyph('', 'M10 6l6 6-6 6'));
    const tally = el('span', 'reel-count'), bar = el('span', 'reel-bar'), fill = el('i');
    const controls = el('div', 'reel-ctl');
    bar.append(fill);
    controls.append(prev, play, next, tally, bar);

    let at = 0;
    function show(i, delay = 0) {
      at = (i + order.length) % order.length;
      load(at);
      load((at + 1) % order.length);
      slides.forEach((slide, n) => slide.classList.toggle('on', n === at));
      logos.forEach((logo, n) => logo.classList.toggle('on', n === at));
      tally.textContent = (at + 1) + ' / ' + order.length;
      reel.classList.remove('run');
      ribbons.classList.remove('pulse');
      void reel.offsetWidth;
      reel.classList.add('run');
      setTimeout(() => ribbons.classList.add('pulse'), delay);
    }
    const announce = () => items.setAttribute('aria-live',
      reel.classList.contains('hold') || still.matches ? 'polite' : 'off');
    fill.addEventListener('animationend', () => show(at + 1));
    prev.addEventListener('click', () => show(at - 1));
    next.addEventListener('click', () => show(at + 1));
    play.addEventListener('click', () => {
      const held = reel.classList.toggle('hold');
      reel.closest('.hero').classList.toggle('held', held);
      play.setAttribute('aria-label', held ? 'Resume the rolling credentials' : 'Pause the rolling credentials');
      announce();
    });
    still.addEventListener('change', announce);

    let inView = true;
    const rest = () => reel.classList.toggle('away', !inView || document.hidden);
    if ('IntersectionObserver' in window) new IntersectionObserver(entries => {
      inView = entries[entries.length - 1].isIntersecting;
      rest();
    }, {threshold: .2}).observe(reel);
    document.addEventListener('visibilitychange', rest);

    items.replaceChildren(...slides);
    art.append(...logos);
    reel.querySelector('.reel-side').append(controls);
    reel.setAttribute('role', 'group');
    reel.setAttribute('aria-roledescription', 'carousel');
    reel.setAttribute('aria-label', 'Credentials, one at a time');
    ribbons.setAttribute('aria-hidden', 'true');
    reel.classList.add('live');
    announce();
    show(0, 1900);
  }
  root.classList.add('js');

  // Land at the filters on phones so that the first result is immediately visible.
  const primary = $('.hero .primary');
  const pointToWork = () => primary.href = phone.matches ? '#viewer' : '#credentials';
  pointToWork();
  phone.addEventListener('change', pointToWork);
  viewer.tabIndex = -1;

  // A link to a credential or a service always works, even after a sector was selected.
  function route() {
    const id = location.hash.slice(1);
    const target = cases.find(c => c.id === id);
    if (target) filter('all', target, false);
    const i = services.findIndex(p => p.id === id);
    if (i >= 0) {
      service(i, false);
      $('#services').scrollIntoView();
    }
  }
  window.addEventListener('hashchange', route);
  all('a[href^="#c-"]').forEach(a => a.addEventListener('click', e => {
    if (location.hash === a.hash) { e.preventDefault(); route(); }
  }));
  route();
  const initial = location.hash;
  if (initial) window.addEventListener('load', () => {
    if (location.hash === initial) requestAnimationFrame(route);
  }, {once: true});

})();
