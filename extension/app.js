(async function () {
  const { BM, GEO } = globalThis;
  const DEFAULTS = { exclude: '', within: '', unseen: false, raw: false, sort: '' };
  const DAY = 864e5, MI_TO_KM = 1.609344;
  const EMPTY = { enabled: true, seen: {}, hidden: {}, stars: {}, saved: [], searches: {}, home: null };
  const store = { ...EMPTY, ...await chrome.storage.local.get(Object.keys(EMPTY)) };

  // Other tabs write too. Take their changes so that this tab never saves over them with old data.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    for (const [k, c] of Object.entries(changes)) if (k in EMPTY && k !== 'enabled' && k !== 'home') store[k] = c.newValue ?? EMPTY[k];
    if (changes.stars || changes.saved || changes.hidden) render();
  });
  // Updating the extension leaves old scripts behind in open tabs; their calls to Chrome throw.
  const save = (...keys) => {
    try { return chrome.storage.local.set(Object.fromEntries(keys.map(k => [k, store[k]]))); } catch { /* tab needs a reload */ }
  };
  // seen: id -> {t: when, p: price, w: higher price before a drop, d: when it dropped}. Version 1 stored only the time.
  for (const id in store.seen) if (typeof store.seen[id] === 'number') store.seen[id] = { t: store.seen[id], p: null };
  for (const [k, days, at] of [['seen', 60, x => x.t], ['hidden', 180, x => x]])
    for (const id in store[k]) if (Date.now() - at(store[k][id]) > days * DAY) delete store[k][id];

  let url, search, filters, items, before, returning, opened;
  let view = 'results', loading = false, dry = false, rounds = 0;
  let home = store.home; // {text, at: [lat, lng], km}

  function el(tag, props = {}, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (k in n) n[k] = v;
      else n.setAttribute(k, v);
    }
    n.append(...kids.filter(x => x != null && x !== false));
    return n;
  }
  function icon(d) {
    const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); s.append(p);
    return s;
  }
  const HEART = 'M12 20s-7.5-4.6-9.3-9.2C1.500 7.500 3.700 4.500 6.900 4.500c2.100 0 3.900 1.200 5.100 3 1.200-1.800 3-3 5.100-3 3.200 0 5.400 3 4.200 6.300C19.500 15.400 12 20 12 20z';
  const CROSS = 'M6 6l12 12M18 6L6 18';

  // ---------- state ----------
  const searchKey = () => BM.norm(search.query) || '(browse)';
  function startSearch() {
    url = location.href;
    search = BM.readUrl(url);
    const past = store.searches[searchKey()];
    returning = !!past;
    filters = { ...DEFAULTS, ...(past && past.filters), min: search.min, max: search.max };
    items = new Map();
    before = structuredClone(store.seen);
    dry = false; rounds = 0; view = 'results'; opened = Date.now();
    persistFilters();
  }
  function persistFilters() {
    const { min, max, ...rest } = filters;
    store.searches[searchKey()] = { filters: rest, at: Date.now() };
    for (const [k] of Object.entries(store.searches).sort((a, b) => b[1].at - a[1].at).slice(200)) delete store.searches[k];
    save('searches');
  }
  function searchUrl(change) {
    const s = { ...search, min: filters.min, max: filters.max, ...change };
    if (store.home) { [s.lat, s.lng] = store.home.at; s.place = ''; }
    if (filters.within) s.radius = String(Math.round(filters.within * MI_TO_KM));
    else s.radius = '';
    return BM.buildUrl(s, location.origin);
  }
  const go = change => { persistFilters(); location.assign(searchUrl(change)); };

  // ---------- distance ----------
  const spots = new Map(); // "Austin, TX" -> [lat, lng], or null when unknown
  async function locate(names) {
    try { return await chrome.runtime.sendMessage({ type: 'locate', names }) || names.map(() => null); }
    catch { return names.map(() => null); }
  }
  async function measure() {
    const names = [...new Set([...items.values()].map(i => i.place))].filter(p => p && !spots.has(p));
    if (names.length) {
      names.forEach(n => spots.set(n, null));
      (await locate(names)).forEach((r, i) => spots.set(names[i], r && r.at));
    }
    for (const it of items.values()) {
      const at = spots.get(it.place);
      it.dist = home && at ? GEO.miles(home.at, at) : null;
    }
    render();
  }
  const distText = d => {
    const n = home?.km ? d * MI_TO_KM : d;
    return `${n < 1 ? '<1' : Math.round(n)} ${home?.km ? 'km' : 'mi'}`;
  };
  // Until a location is typed, use the one Facebook shows on its page ("Austin, Texas · Within 40 mi").
  let guesses = 0;
  async function guessHome() {
    if (home || guesses++ > 20 || !document.body) return;
    for (const n of document.querySelectorAll('span,div[role="button"]')) {
      const m = n.textContent.length < 80 && n.textContent.match(/^\s*(\p{L}[^·]{2,45}?)\s*·\s*(?:within|radius)/iu);
      if (!m) continue;
      const [r] = await locate([m[1]]);
      if (r && !home) { home = { text: m[1], ...r }; syncControls(); measure(); }
      return;
    }
  }
  // Returns false when the typed place is unknown.
  async function applyNear() {
    const text = ui.near.value.trim();
    if (text === (home?.text || '')) return true;
    if (!text) { store.home = home = null; guesses = 0; save('home'); measure(); return true; }
    const [r] = await locate([text]);
    ui.nearBox.classList.toggle('bad', !r);
    if (!r) { toast('Location not found. Try a ZIP code, or a city and state.'); return false; }
    store.home = home = { text, ...r };
    await save('home');
    return true;
  }

  // ---------- reading the page Facebook already loaded ----------
  function harvest() {
    if (!document.body) return false;
    let divider, changed = false;
    for (const a of document.querySelectorAll('a[href*="/marketplace/item/"]')) {
      const id = a.getAttribute('href').match(/item\/(\d+)/)?.[1];
      if (!id) continue;
      const img = a.querySelector('img'), known = items.get(id);
      if (known && (known.image || !img?.src)) continue;
      const texts = [], walk = document.createTreeWalker(a, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) texts.push(walk.currentNode.data);
      const it = BM.parseCard(id, texts, img?.src, img?.alt);
      if (!it) continue;
      divider ??= [...document.querySelectorAll('h2,h3,span[dir]')]
        .find(n => /^results from outside your search$/i.test(n.textContent.trim())) || false;
      it.outside = !!(divider && divider.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING);
      const b = before[id], last = b && it.price !== null && (b.p > it.price ? b.p : b.w > it.price && Date.now() - b.d < 7 * DAY ? b.w : 0);
      if (last) { it.dropped = true; it.was ??= last; }
      if (store.stars[id] && it.image) store.stars[id].image = it.image; // Facebook's image links expire
      items.set(id, it);
      changed = true;
    }
    if (changed) measure();
    return changed;
  }

  // Scrolls Facebook's own page underneath so that it loads its next batch, as normal scrolling does.
  // Stops after a few batches without a match, so it never runs on unattended.
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function loadMore(manual) {
    if (loading || !items.size || !active() || view !== 'results' || document.hidden) return;
    if (manual) { rounds = 0; dry = false; }
    if (dry || rounds >= 4) return;
    loading = true; renderEnd();
    const startUrl = url, total = items.size, shown = result().list.length;
    window.scrollTo(0, document.documentElement.scrollHeight);
    for (let i = 0; i < 16 && items.size === total && url === startUrl; i++) { await wait(250); harvest(); }
    await wait(400);
    loading = false;
    if (url !== startUrl) return;
    harvest();
    dry = items.size === total;
    rounds = result().list.length > shown ? 0 : rounds + 1;
    render(); maybeLoad();
  }
  const maybeLoad = () => { if (ui.app.scrollHeight - ui.app.scrollTop - ui.app.clientHeight < 1200) loadMore(); };

  // ---------- interface ----------
  const host = el('div');
  const shadow = host.attachShadow({ mode: 'open' });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(globalThis.BM_CSS);
  shadow.adoptedStyleSheets = [sheet];
  // Keep typing here from firing Facebook's single-key shortcuts.
  for (const e of ['keydown', 'keypress', 'keyup']) host.addEventListener(e, ev => ev.stopPropagation());

  const ui = {};
  const setFilter = change => { Object.assign(filters, change); rounds = 0; persistFilters(); syncChips(); render(); maybeLoad(); };
  const select = (key, label, options, onchange) => ui[key] = el('select', { className: 'chip', 'aria-label': label, onchange: e => onchange(e.target.value) },
    ...options.map(([value, text]) => el('option', { value }, text)));
  const priceBox = (key, label) => ui[key] = el('input', {
    type: 'number', min: 0, placeholder: label, 'aria-label': label + ' price', oninput: e => setFilter({ [key]: e.target.value }),
    onkeydown: e => { if (e.key === 'Enter') sendPrice(); }
  });
  // Typing filters at once. Leaving the boxes asks Facebook for listings at the new price.
  const sendPrice = () => { if (search.query && (filters.min !== search.min || filters.max !== search.max)) go(); };

  function build() {
    ui.query = el('input', { type: 'text', placeholder: 'Search Marketplace', 'aria-label': 'Search Marketplace', enterKeyHint: 'search' });
    ui.near = el('input', { type: 'text', placeholder: 'ZIP or city, state', 'aria-label': 'Your location', onfocus: e => e.target.select() });
    ui.nearBox = el('label', { className: 'box near' }, 'Near', ui.near);
    ui.near.addEventListener('change', async () => { if (await applyNear() && search.query && ui.query.value.trim() === search.query) go(); else measure(); });
    ui.savedBtn = el('button', { className: 'quiet', onclick: () => { view = view === 'saved' ? 'results' : 'saved'; ui.app.scrollTop = 0; render(); } });
    ui.words = el('input', { type: 'text', className: 'chip words', placeholder: 'Hide words: broken, parts', 'aria-label': 'Hide titles containing', oninput: e => setFilter({ exclude: e.target.value }) });
    ui.priceBox = el('div', { className: 'chip price', onfocusout: e => { if (!ui.priceBox.contains(e.relatedTarget)) sendPrice(); } },
      '$', priceBox('min', 'Min'), 'to', priceBox('max', 'Max'));

    ui.filters = el('div', { className: 'row filters' }, ui.priceBox,
      select('within', 'Distance', [['', 'Any distance'], ...[5, 10, 20, 40, 60, 100, 250].map(n => [n, `Within ${n} mi`])], async v => {
        if (v && !home) { ui.within.value = ''; ui.near.focus(); return toast('Enter your ZIP or city first, so distance can be measured.'); }
        setFilter({ within: v });
        // Nearer than what is loaded only needs filtering; farther needs a new search.
        const loaded = Number(search.radius) / MI_TO_KM || 40;
        if (search.query && (v ? Number(v) > loaded + 1 : search.radius)) go();
      }),
      select('days', 'Listed', [['', 'Any time'], ['1', 'Last 24 hours'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['unseen', "New to me"]], v => {
        setFilter({ unseen: v === 'unseen' });
        const days = v === 'unseen' ? '' : v;
        if (days !== search.days) go({ days });
      }),
      select('condition', 'Condition', [['', 'Any condition'], ['new', 'New'], ['new,used_like_new', 'Like new or better'], ['new,used_like_new,used_good', 'Good or better']], condition => go({ condition })),
      select('delivery', 'Delivery', [['', 'Pickup or shipping'], ['local_pick_up', 'Pickup'], ['shipping', 'Shipping']], delivery => go({ delivery })),
      ui.words, el('div', { className: 'spacer' }),
      select('sort', 'Sort by', [['', 'Best match'], ['new', 'Newest'], ['near', 'Nearest'], ['low', 'Lowest price'], ['high', 'Highest price'], ['drop', 'Biggest price drop']], v => {
        if (v === 'near' && !home) { syncChips(); ui.near.focus(); return toast('Enter your ZIP or city first, so distance can be measured.'); }
        setFilter({ sort: v });
        const order = { new: 'creation_time_descend', near: 'distance_ascend' }[v] || '';
        if (order !== search.order && (order || !v)) go({ order });
      }));

    ui.info = el('div', { className: 'info', role: 'status' });
    ui.searches = el('div', { className: 'searches' });
    ui.grid = el('div', { className: 'grid' });
    ui.end = el('div', { className: 'end' });
    ui.toast = el('div', { className: 'toast', role: 'status', hidden: true });
    ui.app = el('div', { className: 'app', onscroll: maybeLoad },
      el('div', { className: 'top' },
        el('div', { className: 'row' },
          el('form', { className: 'row', onsubmit: async e => {
            e.preventDefault();
            const query = ui.query.value.trim();
            if (!query) return ui.query.focus();
            if (!await applyNear()) return;
            // A different search starts with fresh prices.
            if (BM.norm(query) === BM.norm(search.query)) return go({ query });
            location.assign(BM.buildUrl(freshSearch(query), location.origin));
          } }, el('label', { className: 'box what' }, ui.query), ui.nearBox, el('button', { className: 'go', type: 'submit' }, 'Search')),
          ui.savedBtn,
          el('button', { className: 'quiet', onclick: () => toggle(false) }, 'Facebook view')),
        ui.filters),
      el('main', {}, ui.info, ui.searches, ui.grid, ui.end), ui.toast);
    ui.pill = el('button', { className: 'pill', onclick: () => toggle(true) }, 'Better Marketplace');
    shadow.append(ui.app, ui.pill);
    document.documentElement.append(host);
  }
  function freshSearch(query) {
    const past = store.searches[BM.norm(query)]?.filters || {};
    const s = { query, place: store.home ? '' : search.place, order: { new: 'creation_time_descend', near: 'distance_ascend' }[past.sort] };
    if (store.home) [s.lat, s.lng] = store.home.at;
    if (past.within) s.radius = String(Math.round(past.within * MI_TO_KM));
    return s;
  }

  function syncChips() {
    for (const o of ui.within.options) if (o.value) o.textContent = home?.km ? `Within ${Math.round(o.value * MI_TO_KM)} km` : `Within ${o.value} mi`;
    ui.within.value = filters.within; ui.sort.value = filters.sort;
    ui.days.value = filters.unseen ? 'unseen' : search.days;
    ui.condition.value = search.condition; ui.delivery.value = search.delivery;
    for (const k of ['within', 'days', 'condition', 'delivery', 'sort']) {
      if (ui[k].selectedIndex < 0) ui[k].value = '';
      ui[k].classList.toggle('set', !!ui[k].value);
    }
    ui.priceBox.classList.toggle('set', !!(filters.min || filters.max));
    ui.words.classList.toggle('set', !!filters.exclude);
  }
  function syncControls() {
    if (shadow.activeElement !== ui.query) ui.query.value = search.query;
    if (shadow.activeElement !== ui.near) ui.near.value = home?.text || '';
    ui.min.value = filters.min; ui.max.value = filters.max; ui.words.value = filters.exclude;
    syncChips();
  }

  let toastTimer;
  function toast(text, action, run) {
    ui.toast.replaceChildren(text, ...(action ? [el('button', { onclick: () => { ui.toast.hidden = true; run(); } }, action)] : []));
    ui.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { ui.toast.hidden = true; }, 6000);
  }

  const searchName = () => [search.query, filters.min && filters.max ? `$${filters.min} to $${filters.max}` : filters.max ? `under $${filters.max}` : filters.min ? `over $${filters.min}` : '',
    filters.within && distText(Number(filters.within))].filter(Boolean).join(', ');
  function saveSearch() {
    const { min, max, ...rest } = filters, name = searchName();
    store.saved = [{ name, link: searchUrl(), key: searchKey(), filters: rest }, ...store.saved.filter(s => s.name !== name)];
    save('saved'); render(); toast('Search saved with its filters.');
  }
  const savedSearches = () => store.saved.map(s => el('div', {},
    el('button', { onclick: async () => {
      store.searches[s.key] = { filters: s.filters, at: Date.now() };
      await save('searches');
      location.assign(s.link);
    } }, s.name),
    el('button', { 'aria-label': 'Delete saved search ' + s.name, onclick: () => { store.saved = store.saved.filter(x => x.name !== s.name); save('saved'); render(); } }, '✕')));

  const result = () => BM.apply([...items.values()], filters, { query: search.query, hidden: store.hidden, seen: returning ? before : {} });

  let seenTimer;
  const seenWatcher = new IntersectionObserver(entries => {
    for (const e of entries) {
      const it = e.isIntersecting && items.get(e.target.dataset.id);
      if (!it || (store.seen[it.id] && store.seen[it.id].p === it.price)) continue;
      const old = store.seen[it.id], now = Date.now();
      store.seen[it.id] = { t: now, p: it.price, ...(old?.p > it.price && it.price !== null && { w: old.p, d: now }) };
      seenTimer ??= setTimeout(() => { seenTimer = null; save('seen'); }, 500);
    }
  }, { threshold: 0.6 });

  const cards = new Map(); // id -> {sig, node}; reused so images do not flicker
  function card(it, typical) {
    const live = view === 'results', isNew = live && returning && !before[it.id];
    const off = typical && it.price > 0 ? Math.round((1 - it.price / typical) * 100) : 0;
    const note = !live ? '' : it.dropped ? 'Price dropped' : off >= 30 ? `${off}% below typical` : '';
    const starred = !!store.stars[it.id], dist = home && it.dist != null ? distText(it.dist) : '';
    const sig = [it.image, it.copies, isNew, note, starred, dist, view].join('|');
    const old = cards.get(it.id);
    if (old?.sig === sig) return old.node;
    const blank = () => el('div', { className: 'pic' });
    const node = el('article', { className: 'card' },
      el('a', { href: `${location.origin}/marketplace/item/${it.id}/`, target: '_blank', rel: 'noopener' },
        it.image ? el('img', { className: 'pic', src: it.image, alt: '', onerror: e => e.target.replaceWith(blank()) }) : blank(),
        el('div', { className: 'line' },
          el('span', {}, el('b', {}, it.label || 'No price'), it.was ? el('s', {}, it.was.toLocaleString()) : null),
          dist && el('span', { className: 'dist', title: 'Straight-line distance to the listing\'s town' }, dist)),
        el('div', { className: 'title', title: it.title }, it.title),
        el('div', { className: 'meta' }, [it.place, it.extra, it.copies > 1 && `${it.copies} copies`].filter(Boolean).join(' · ')),
        note && el('div', { className: 'deal' }, note)),
      isNew && el('span', { className: 'new' }, 'New'),
      el('div', { className: 'tools' },
        live && el('button', { 'aria-label': 'Hide listing', title: 'Hide', onclick: () => {
          store.hidden[it.id] = Date.now(); save('hidden'); render(); maybeLoad();
          toast('Listing hidden.', 'Undo', () => { delete store.hidden[it.id]; save('hidden'); render(); });
        } }, icon(CROSS)),
        el('button', { className: starred ? 'on' : '', 'aria-pressed': String(starred), 'aria-label': 'Save listing', title: starred ? 'Remove from saved' : 'Save', onclick: () => {
          if (store.stars[it.id]) delete store.stars[it.id]; else store.stars[it.id] = { ...it, copies: 1 };
          save('stars'); render();
        } }, icon(HEART))));
    node.dataset.id = it.id;
    if (old) seenWatcher.unobserve(old.node);
    seenWatcher.observe(node);
    cards.set(it.id, { sig, node });
    return node;
  }

  const WHY = { offTopic: 'off-topic', excluded: 'hidden words', price: 'price', far: 'too far', bait: 'fake price', outside: 'outside your area', seen: 'already seen', dismissed: 'hidden by you' };
  const link = (text, onclick, title = '') => el('button', { className: 'link', onclick, title }, text);
  function render() {
    if (!ui.app) return;
    const stars = Object.values(store.stars);
    const savedCount = stars.length + store.saved.length;
    ui.savedBtn.textContent = view === 'saved' ? 'Back to results' : savedCount ? `Saved (${savedCount})` : 'Saved';
    ui.savedBtn.classList.toggle('on', view === 'saved');
    ui.filters.hidden = view === 'saved';
    ui.searches.hidden = view !== 'saved' && !!search.query;
    ui.searches.replaceChildren(...(ui.searches.hidden ? [] : savedSearches()));
    let list = stars, typical = null, info;
    if (view === 'saved') {
      info = [savedCount ? 'Prices are from when you saved each listing.' : 'Nothing saved yet. Use the heart on a listing, or Save search on a results page.'];
    } else {
      const r = result();
      ({ list, typical } = r);
      const why = Object.entries(r.reasons).sort((a, b) => b[1] - a[1]);
      const soft = why.filter(([k]) => BM.SOFT.includes(k)).reduce((n, [, c]) => n + c, 0);
      info = !items.size ? [] : [el('span', {}, el('b', {}, String(list.length)), ` result${list.length === 1 ? '' : 's'}`),
        why.length && el('span', {}, 'Filtered out: ' + why.map(([k, n]) => `${n} ${WHY[k]}`).join(', ')),
        soft ? link('Show junk too', () => setFilter({ raw: true })) : filters.raw && link('Hide junk again', () => setFilter({ raw: false })),
        search.query && link('Save search', saveSearch)].filter(Boolean);
    }
    const text = info.map(n => n.textContent ?? n).join('|');
    if (ui.info.dataset.text !== text) { ui.info.dataset.text = text; ui.info.replaceChildren(...info); }
    const nodes = list.map(i => card(i, typical));
    const same = nodes.length === ui.grid.children.length && nodes.every((n, i) => ui.grid.children[i] === n);
    if (!same) {
      const top = ui.app.scrollTop;
      ui.grid.replaceChildren(...nodes);
      ui.app.scrollTop = top;
    }
    renderEnd();
  }
  function renderEnd() {
    if (view === 'saved') return ui.end.replaceChildren();
    if (!items.size) {
      const slow = Date.now() - opened > 12000;
      return ui.end.replaceChildren(slow ? 'No listings found. You may need to log in to Facebook.' : 'Loading listings…',
        ...(slow ? [el('button', { className: 'chip', onclick: () => toggle(false) }, 'Open Facebook view')] : []));
    }
    if (loading) return ui.end.replaceChildren('Loading more…');
    if (!dry && rounds < 4) return ui.end.replaceChildren();
    ui.end.replaceChildren(dry ? "That's everything Facebook has loaded." : 'Nothing in the last few batches passed your filters.',
      el('button', { className: 'chip', onclick: () => loadMore(true) }, 'Keep looking'));
  }

  // ---------- lifecycle ----------
  const active = () => store.enabled && BM.isBrowsePage(location.pathname);
  function show() {
    ui.app.hidden = !active();
    ui.pill.hidden = store.enabled || !BM.isBrowsePage(location.pathname);
    document.documentElement.style.scrollbarWidth = active() ? 'none' : ''; // avoid two scrollbars
  }
  function toggle(on) {
    store.enabled = on; save('enabled'); show();
    if (on) { harvest(); render(); maybeLoad(); }
    else window.scrollTo(0, 0);
  }

  document.addEventListener('visibilitychange', () => { if (!document.hidden && items.size) maybeLoad(); });
  startSearch(); build(); syncControls(); show(); render();
  // Facebook swaps pages without reloading and streams cards in, so check regularly.
  setInterval(() => {
    if (!host.isConnected) document.documentElement.append(host);
    if (location.href !== url) { startSearch(); cards.clear(); syncControls(); show(); render(); }
    if (!active()) return;
    const first = !items.size;
    if (harvest() && first) setTimeout(maybeLoad, 1000);
    if (!items.size) renderEnd();
    guessHome();
  }, 400);
})();
