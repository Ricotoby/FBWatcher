(async function () {
  const { BM } = globalThis;
  const DEFAULTS = { strict: true, exclude: '', noBait: true, nearOnly: true, dedupe: true, newOnly: false, sort: '' };
  const DAY = 864e5;
  const store = Object.assign({ enabled: true, seen: {}, hidden: {}, stars: {}, saved: [], searches: {} },
    await chrome.storage.local.get(['enabled', 'seen', 'hidden', 'stars', 'saved', 'searches']));

  // Updates to the extension leave old scripts behind in open tabs; their storage calls throw.
  const save = (...keys) => {
    try { chrome.storage.local.set(Object.fromEntries(keys.map(k => [k, store[k]]))); } catch { /* reload needed */ }
  };
  for (const [k, days] of [['seen', 60], ['hidden', 180]])
    for (const id in store[k]) if (Date.now() - store[k][id] > days * DAY) delete store[k][id];

  let url, search, filters, items, before, returning, view = 'results', loading = false, dry = false, rounds = 0;

  function el(tag, props = {}, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (k in n) n[k] = v;
      else n.setAttribute(k, v);
    }
    n.append(...kids.filter(x => x != null));
    return n;
  }

  // ---------- state ----------
  const searchKey = () => BM.norm(search.query) || '(browse)';
  function startSearch() {
    url = location.href;
    search = BM.readUrl(url);
    const past = store.searches[searchKey()];
    returning = !!past;
    filters = { ...DEFAULTS, ...(past && past.filters), min: search.min, max: search.max };
    items = new Map();
    before = { ...store.seen };
    dry = false; rounds = 0; view = 'results';
    persistFilters();
  }
  function persistFilters() {
    const { min, max, ...rest } = filters;
    store.searches[searchKey()] = { filters: rest, at: Date.now() };
    const old = Object.entries(store.searches).sort((a, b) => b[1].at - a[1].at).slice(200);
    for (const [k] of old) delete store.searches[k];
    save('searches');
  }
  const go = change => location.assign(BM.buildUrl({ ...search, min: filters.min, max: filters.max, ...change }, location.origin));

  // ---------- reading the page Facebook already loaded ----------
  function harvest() {
    const divider = [...document.querySelectorAll('h2,h3,span[dir]')]
      .find(n => /^results from outside your search$/i.test(n.textContent.trim()));
    let changed = false;
    for (const a of document.querySelectorAll('a[href*="/marketplace/item/"]')) {
      const id = a.getAttribute('href').match(/item\/(\d+)/)?.[1];
      if (!id) continue;
      const img = a.querySelector('img');
      const known = items.get(id);
      if (known && (known.image || !img?.src)) continue;
      const texts = [], walk = document.createTreeWalker(a, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) texts.push(walk.currentNode.data);
      const it = BM.parseCard(id, texts, img?.src, img?.alt);
      if (!it) continue;
      it.outside = !!(divider && divider.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING);
      items.set(id, it);
      changed = true;
    }
    return changed;
  }

  // Scrolls Facebook's own page underneath so that it loads its next batch, as normal scrolling does.
  // Stops after a few batches without a match, so it never runs on unattended.
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function loadMore(manual) {
    if (loading || !active() || view !== 'results' || document.hidden) return;
    if (manual) { rounds = 0; dry = false; }
    if (dry || rounds >= 4) return;
    loading = true; renderEnd();
    const startUrl = url, total = items.size, shown = result().list.length;
    window.scrollTo(0, document.documentElement.scrollHeight);
    for (let i = 0; i < 12 && items.size === total && url === startUrl; i++) { await wait(300); harvest(); }
    await wait(700);
    loading = false;
    if (url !== startUrl) return;
    harvest();
    dry = items.size === total;
    rounds = result().list.length > shown ? 0 : rounds + 1;
    render();
    if (nearEnd()) loadMore();
  }
  const nearEnd = () => ui.main.scrollHeight - ui.main.scrollTop - ui.main.clientHeight < 700;

  // ---------- interface ----------
  const host = el('div');
  const shadow = host.attachShadow({ mode: 'open' });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(globalThis.BM_CSS);
  shadow.adoptedStyleSheets = [sheet];
  // Keep typing here from firing Facebook's single-key shortcuts.
  for (const e of ['keydown', 'keypress', 'keyup']) host.addEventListener(e, ev => ev.stopPropagation());

  const ui = {};
  const setFilter = (k, v) => { filters[k] = v; rounds = 0; persistFilters(); render(); maybeLoad(); };
  const maybeLoad = () => { if (nearEnd()) loadMore(); };
  const check = (key, label) => {
    ui[key] = el('input', { type: 'checkbox', onchange: e => setFilter(key, e.target.checked) });
    return el('label', { className: 'check' }, ui[key], el('span', {}, label));
  };
  const select = (key, options, onchange) => {
    ui[key] = el('select', { onchange: e => onchange(e.target.value) },
      ...options.map(([value, text]) => el('option', { value }, text)));
    return ui[key];
  };
  const priceBox = (key, label) => ui[key] = el('input', {
    type: 'number', min: 0, placeholder: label, 'aria-label': label + ' price',
    oninput: e => setFilter(key, e.target.value),
    onkeydown: e => { if (e.key === 'Enter') go(); }
  });

  function build() {
    ui.query = el('input', { type: 'search', placeholder: 'What are you looking for?', 'aria-label': 'Search Marketplace' });
    ui.starsBtn = el('button', { className: 'btn', onclick: () => { view = view === 'stars' ? 'results' : 'stars'; render(); } });
    const header = el('header', {},
      el('form', { onsubmit: e => {
        e.preventDefault();
        const query = ui.query.value.trim();
        if (!query) return ui.query.focus();
        // A different search starts with fresh prices; repeating one sends the prices typed at the side.
        go(BM.norm(query) === BM.norm(search.query) ? { query } : { query, min: '', max: '' });
      } }, ui.query, el('button', { className: 'btn go', type: 'submit' }, 'Search')),
      el('div', { className: 'spacer' }),
      el('button', { className: 'btn ftoggle', onclick: () => ui.app.classList.toggle('filters') }, 'Filters'),
      ui.starsBtn,
      el('button', { className: 'btn', title: 'Change location or radius there', onclick: () => toggle(false) }, 'Facebook view'));

    ui.exclude = el('input', { type: 'text', placeholder: 'broken, parts, case', oninput: e => setFilter('exclude', e.target.value) });
    ui.savedList = el('div', { className: 'saved' });
    ui.saveBtn = el('button', { className: 'btn', onclick: saveSearch }, 'Save this search');
    const aside = el('aside', {},
      el('label', { className: 'field' }, el('span', {}, 'Hide titles containing'), ui.exclude,
        el('span', { className: 'hint' }, 'Separate words or phrases with commas.')),
      el('div', { className: 'field' }, el('span', {}, 'Price'),
        el('div', { className: 'row' }, priceBox('min', 'Min'), priceBox('max', 'Max')),
        el('span', { className: 'hint' }, 'Filters as you type. Press Enter to search Facebook again at this price.')),
      el('label', { className: 'field' }, el('span', {}, 'Listed'),
        select('days', [['', 'Any time'], ['1', 'Last 24 hours'], ['7', 'Last 7 days'], ['30', 'Last 30 days']], days => go({ days }))),
      el('label', { className: 'field' }, el('span', {}, 'Condition'),
        select('condition', [['', 'Any'], ['new', 'New'], ['new,used_like_new', 'Like new or better'], ['new,used_like_new,used_good', 'Good or better']], condition => go({ condition }))),
      el('label', { className: 'field' }, el('span', {}, 'Delivery'),
        select('delivery', [['', 'Any'], ['local_pick_up', 'Local pickup'], ['shipping', 'Shipping']], delivery => go({ delivery }))),
      el('div', { className: 'checks' },
        check('strict', 'Title must contain my search words'),
        check('nearOnly', 'Hide results outside my area'),
        check('noBait', 'Hide fake prices ($1, $1234)'),
        check('dedupe', 'Combine duplicate listings'),
        check('newOnly', "Only listings I haven't seen")),
      el('div', { className: 'field' }, el('h2', {}, 'Saved searches'), ui.savedList, ui.saveBtn));

    ui.count = el('span', { className: 'count', role: 'status' });
    ui.info = el('span', { className: 'hint' });
    ui.unhide = el('button', { className: 'link', onclick: () => {
      for (const id of items.keys()) delete store.hidden[id];
      save('hidden'); render();
    } });
    ui.sortRow = select('sort', [['', 'Best match'], ['creation_time_descend', 'Newest'], ['distance_ascend', 'Nearest'],
      ['low', 'Price: low to high'], ['high', 'Price: high to low'], ['drop', 'Biggest price drop']], v => {
      const local = ['low', 'high', 'drop'].includes(v);
      setFilter('sort', local ? v : '');
      if (!local && v !== search.order) go({ order: v });
    });
    ui.sortRow.setAttribute('aria-label', 'Sort by');
    ui.grid = el('div', { className: 'grid' });
    ui.end = el('div', { className: 'end' });
    ui.main = el('main', { onscroll: maybeLoad },
      el('div', { className: 'bar' }, ui.count, ui.info, ui.unhide, el('div', { className: 'spacer' }), ui.sortRow), ui.grid, ui.end);
    ui.app = el('div', { className: 'app' }, header, aside, ui.main);
    ui.pill = el('button', { className: 'pill', onclick: () => toggle(true) }, 'Better Marketplace');
    shadow.append(ui.app, ui.pill);
    document.body.append(host);
  }

  function syncControls() {
    ui.query.value = search.query;
    for (const k of ['min', 'max', 'exclude']) ui[k].value = filters[k];
    for (const k of ['strict', 'nearOnly', 'noBait', 'dedupe', 'newOnly']) ui[k].checked = filters[k];
    for (const k of ['days', 'condition', 'delivery']) ui[k].value = search[k];
    ui.sort.value = filters.sort || search.order;
    if (ui.sort.selectedIndex < 0) ui.sort.value = '';
    ui.saveBtn.hidden = !search.query;
    renderSaved();
  }

  function saveSearch() {
    const { min, max, ...rest } = filters;
    const link = BM.buildUrl({ ...search, min, max }, location.origin);
    const price = min && max ? `${min} to ${max}` : max ? `under ${max}` : min ? `over ${min}` : '';
    const name = [search.query, price].filter(Boolean).join(', ');
    store.saved = [{ name, link, key: searchKey(), filters: rest }, ...store.saved.filter(s => s.name !== name)];
    save('saved'); renderSaved();
  }
  function renderSaved() {
    ui.savedList.replaceChildren(...(store.saved.length ? store.saved.map(s => el('div', { className: 'row' },
      el('button', { title: s.name, onclick: async () => {
        store.searches[s.key] = { filters: s.filters, at: Date.now() };
        await chrome.storage.local.set({ searches: store.searches });
        location.assign(s.link);
      } }, s.name),
      el('button', { className: 'x', 'aria-label': 'Delete saved search ' + s.name, onclick: () => {
        store.saved = store.saved.filter(x => x !== s); save('saved'); renderSaved();
      } }, '✕')))
      : [el('span', { className: 'hint' }, 'None yet. Saved searches keep your filters too.')]));
  }

  const result = () => BM.apply([...items.values()], filters, { query: search.query, hidden: store.hidden, seen: returning ? before : {} });

  const seenWatcher = new IntersectionObserver(entries => {
    let any = false;
    for (const e of entries) if (e.isIntersecting && !store.seen[e.target.dataset.id]) {
      store.seen[e.target.dataset.id] = Date.now(); any = true;
    }
    if (any) save('seen');
  }, { threshold: 0.6 });

  const cards = new Map(); // id -> {sig, node}; reused so images do not flicker
  function card(it, typical) {
    const isNew = view === 'results' && returning && !before[it.id];
    const off = typical && it.price > 0 ? Math.round((1 - it.price / typical) * 100) : 0;
    const deal = view === 'results' && off >= 30 ? `${off}% below typical here` : '';
    const starred = !!store.stars[it.id];
    const sig = [it.image, it.copies, isNew, deal, starred, view].join('|');
    const old = cards.get(it.id);
    if (old?.sig === sig) return old.node;
    const node = el('article', { className: 'card' },
      el('a', { href: `${location.origin}/marketplace/item/${it.id}/`, target: '_blank', rel: 'noopener' },
        it.image ? el('img', { className: 'pic', src: it.image, alt: '' }) : el('div', { className: 'pic' }),
        el('div', { className: 'price' }, it.label || 'No price', it.was ? el('s', {}, it.was.toLocaleString()) : null),
        el('div', { className: 'title', title: it.title }, it.title),
        el('div', { className: 'meta' }, [it.place, it.extra, it.copies > 1 && `${it.copies} identical listings`].filter(Boolean).join(' · ')),
        deal ? el('div', { className: 'deal' }, deal) : null),
      isNew ? el('span', { className: 'new' }, 'New') : null,
      el('div', { className: 'tools' },
        el('button', { className: starred ? 'on' : '', 'aria-pressed': String(starred), onclick: () => {
          if (starred) delete store.stars[it.id]; else store.stars[it.id] = { ...it, copies: 1 };
          save('stars'); render();
        } }, starred ? 'Saved' : 'Save'),
        view === 'results' ? el('button', { onclick: () => { store.hidden[it.id] = Date.now(); save('hidden'); render(); maybeLoad(); } }, 'Hide') : null));
    node.dataset.id = it.id;
    if (old) seenWatcher.unobserve(old.node);
    seenWatcher.observe(node);
    cards.set(it.id, { sig, node });
    return node;
  }

  const WHY = { offTopic: 'off-topic', excluded: 'excluded words', price: 'price', bait: 'fake price', outside: 'outside your area', seen: 'already seen', dismissed: 'hidden by you' };
  function render() {
    const stars = Object.values(store.stars);
    ui.starsBtn.textContent = view === 'stars' ? 'Back to results' : `Saved listings (${stars.length})`;
    ui.sortRow.hidden = view === 'stars';
    let list = stars, typical = null;
    if (view === 'stars') {
      ui.count.textContent = `${stars.length} saved listing${stars.length === 1 ? '' : 's'}`;
      ui.info.textContent = 'Prices are from when you saved them.';
      ui.unhide.hidden = true;
    } else {
      const r = result();
      ({ list, typical } = r);
      ui.count.textContent = `${list.length} match${list.length === 1 ? '' : 'es'}`;
      const why = Object.entries(r.reasons).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n} ${WHY[k]}`);
      ui.info.textContent = [`${items.size} loaded so far`, why.length && `Filtered out: ${why.join(', ')}`,
        typical && `Typical price ${Math.round(typical).toLocaleString()}`].filter(Boolean).join('. ');
      ui.unhide.hidden = !r.reasons.dismissed;
      ui.unhide.textContent = 'Bring back hidden';
    }
    const nodes = list.map(i => card(i, typical));
    const same = nodes.length === ui.grid.children.length && nodes.every((n, i) => ui.grid.children[i] === n);
    if (!same) {
      const top = ui.main.scrollTop;
      ui.grid.replaceChildren(...nodes);
      ui.main.scrollTop = top;
    }
    renderEnd();
  }
  function renderEnd() {
    if (view === 'stars') {
      return ui.end.replaceChildren(...(Object.keys(store.stars).length ? [] : ['Press Save on a listing to keep it here.']));
    }
    if (loading) return ui.end.replaceChildren('Loading more from Facebook…');
    const msg = !items.size ? 'No listings found on this page. Check that you are logged in, or try Facebook view.'
      : dry ? 'Facebook has no more results to load right now.'
      : rounds >= 4 ? 'The last few batches had nothing that passed your filters.' : '';
    ui.end.replaceChildren(msg, el('button', { className: 'btn', onclick: () => loadMore(true) }, 'Load more'));
  }

  // ---------- lifecycle ----------
  const active = () => store.enabled && BM.isBrowsePage(location.pathname);
  function show() {
    ui.app.hidden = !active();
    ui.pill.hidden = store.enabled || !BM.isBrowsePage(location.pathname);
  }
  function toggle(on) {
    store.enabled = on; save('enabled'); show();
    if (on) { harvest(); render(); maybeLoad(); }
    else window.scrollTo(0, 0);
  }

  startSearch();
  build();
  syncControls();
  show();
  harvest();
  render();
  // Facebook swaps pages without reloading and streams cards in, so check regularly.
  setInterval(() => {
    if (!host.isConnected) document.body.append(host);
    if (location.href !== url) {
      startSearch(); cards.clear(); syncControls(); show();
    }
    if (active() && harvest()) render();
  }, 500);
  setTimeout(maybeLoad, 2000);
})();
