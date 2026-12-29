// Pure logic: no DOM rendering, no storage. Loaded by both the extension and the tests.
(function (root) {
  const CURRENCY = /\p{Sc}|^[A-Z]{2,3}\s?\d|\d\s?(kr|zł|Kč|Ft|lei|[A-Z]{3})$/u;
  const PRICE_PART = /(?:[A-Z]{0,3}\s?\p{Sc}|[A-Z]{2,3})\s?\d[\d.,\u00a0\u202f]*|\d[\d.,\s\u00a0\u202f]*\s?(?:\p{Sc}|kr|zł|Kč|Ft|lei|[A-Z]{3})/gu;
  const BADGE = /^(just listed|sponsored|new|pending|sold|price drop|ships to you|local pickup only|free shipping|·|•)$/i;
  const STOP = new Set(['a', 'an', 'the', 'for', 'and', 'or', 'of', 'in', 'with', 'to', 'on']);

  const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

  function toNumber(text) {
    let s = text.replace(/[^\d.,]/g, '').replace(/[.,]+$/, '');
    // A separator followed by one or two final digits is a decimal point; all others group thousands.
    const m = s.match(/^(.*)[.,](\d{1,2})$/);
    return m ? Number(m[1].replace(/[.,]/g, '') + '.' + m[2]) : Number(s.replace(/[.,]/g, ''));
  }

  // Returns {price, was, label} or null when the text is not purely a price.
  function parsePrice(text) {
    const t = text.trim();
    if (/^free$/i.test(t)) return { price: 0, was: null, label: 'Free' };
    if (t.length > 40 || !CURRENCY.test(t)) return null;
    const parts = t.match(PRICE_PART);
    if (!parts || t.replace(PRICE_PART, '').trim()) return null;
    const nums = parts.map(toNumber);
    return { price: nums[0], was: nums[1] > nums[0] ? nums[1] : null, label: parts[0].trim() };
  }

  // Turns a card's visible text pieces into a listing.
  function parseCard(id, texts, image, alt) {
    let price = null, was = null, label = '';
    const rest = [];
    for (const raw of texts) {
      const t = raw.trim();
      if (!t || BADGE.test(t)) continue;
      const p = parsePrice(t);
      if (p && price === null) ({ price, was, label } = p);
      else if (p && was === null && !rest.length) was = p.price > price ? p.price : null;
      else rest.push(t);
    }
    const title = rest[0] || (alt || '').replace(/ in [^,]+, [^,]+$/, '');
    if (!title) return null;
    return { id, title, price, was, label, place: rest[1] || '', extra: rest.slice(2).join(' · '), image: image || '' };
  }

  const singular = w => (w.length > 3 ? w.replace(/(?<!s)s$/, '') : w);
  function hasPhrase(title, phrase) {
    const words = norm(phrase).split(' ').map(singular).join(' ');
    return !!words && ` ${norm(title).split(' ').map(singular).join(' ')} `.includes(` ${words} `);
  }

  // Every meaningful query word must be in the title. Longer words also match when joined or
  // split differently ("mac book" / "macbook", "gtx1080" / "gtx 1080").
  // "couch or sofa" accepts either.
  function matchesQuery(title, query) {
    const options = String(query).split(/\s+or\s+/i);
    if (options.length > 1) return options.some(q => matchesQuery(title, q));
    const joined = norm(title).replace(/ /g, '');
    return norm(query).split(' ').filter(w => w && !STOP.has(w)).every(w =>
      hasPhrase(title, w) ||
      ((w.length >= 5 || (w.length >= 3 && /\d/.test(w))) && joined.includes(singular(w))));
  }

  const isBait = p => p === 1 || [1234, 12345, 123456, 1234567].includes(p) || /^(1{4,}|9{5,})$/.test(String(p));
  const splitWords = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean);
  const amount = v => (v === '' || v == null || isNaN(v) ? null : Number(v));

  // Why a listing is hidden, or null if it should show. SOFT reasons are guesses about junk, which
  // the "Show" link (f.raw) turns off; the others are things the person asked for.
  const SOFT = ['offTopic', 'bait', 'outside'];
  function hiddenReason(it, f, ctx) {
    if (ctx.hidden[it.id]) return 'dismissed';
    if (splitWords(f.exclude).some(w => hasPhrase(it.title, w))) return 'excluded';
    const min = amount(f.min), max = amount(f.max);
    if (it.price !== null && ((min !== null && it.price < min) || (max !== null && it.price > max))) return 'price';
    const within = amount(f.within), known = within !== null && it.dist != null;
    if (known && it.dist > within) return 'far';
    if (f.unseen && ctx.seen[it.id]) return 'seen';
    if (f.raw) return null;
    if (!known && it.outside) return 'outside';
    if (ctx.query && !matchesQuery(it.title, ctx.query)) return 'offTopic';
    if (it.price !== null && isBait(it.price)) return 'bait';
    return null;
  }

  function median(items) {
    const p = items.map(i => i.price).filter(x => x > 0).sort((a, b) => a - b);
    if (!p.length) return null;
    const m = p.length >> 1;
    return p.length % 2 ? p[m] : (p[m - 1] + p[m]) / 2;
  }

  function apply(items, f, ctx) {
    const reasons = {}, groups = new Map();
    for (const it of items) {
      const r = hiddenReason(it, f, ctx);
      if (r) { reasons[r] = (reasons[r] || 0) + 1; continue; }
      // Same title and price is a repost, unless the title is too generic to tell ("Desk").
      const title = norm(it.title), same = !f.raw && title.split(' ').length >= 3;
      const key = same ? `${title}|${it.price}` : it.id, kept = groups.get(key);
      const copies = (kept?.copies || 0) + 1;
      const nearer = kept && (it.dist ?? Infinity) < (kept.dist ?? Infinity);
      groups.set(key, { ...(kept && !nearer ? kept : it), copies });
    }
    const list = [...groups.values()];
    const last = (v, bad) => (v === null ? bad : v);
    if (f.sort === 'low') list.sort((a, b) => last(a.price, Infinity) - last(b.price, Infinity));
    if (f.sort === 'high') list.sort((a, b) => last(b.price, -1) - last(a.price, -1));
    if (f.sort === 'near') list.sort((a, b) => (a.dist ?? Infinity) - (b.dist ?? Infinity));
    const drop = i => (i.was ? 1 - i.price / i.was : 0);
    if (f.sort === 'drop') list.sort((a, b) => drop(b) - drop(a));
    return { list, reasons, typical: ctx.query && list.length >= 8 ? median(list) : null };
  }

  // Search options Facebook itself understands, read from and written to its URL.
  function readUrl(href) {
    const u = new URL(href), q = u.searchParams;
    const first = u.pathname.split('/')[2] || '';
    const place = ['', 'search', 'category', 'you', 'item', 'create', 'inbox', 'selling', 'buying', 'notifications', 'profile', 'groups'].includes(first) ? '' : first;
    return {
      query: q.get('query') || '', place,
      min: q.get('minPrice') || '', max: q.get('maxPrice') || '',
      days: q.get('daysSinceListed') || '', condition: q.get('itemCondition') || '',
      delivery: q.get('deliveryMethod') || '', order: q.get('sortBy') || '',
      radius: q.get('radius') || '', lat: q.get('latitude') || '', lng: q.get('longitude') || ''
    };
  }
  function buildUrl(s, origin = 'https://www.facebook.com') {
    const u = new URL(`/marketplace/${s.place ? s.place + '/' : ''}search/`, origin);
    const map = { query: 'query', min: 'minPrice', max: 'maxPrice', days: 'daysSinceListed', condition: 'itemCondition', delivery: 'deliveryMethod', order: 'sortBy', radius: 'radius', lat: 'latitude', lng: 'longitude' };
    for (const k in map) if (s[k]) u.searchParams.set(map[k], s[k]);
    u.searchParams.set('exact', 'false');
    return u.href;
  }
  // Pages that hold a grid of listings, as opposed to an item, the inbox, selling pages...
  const isBrowsePage = path => /^\/marketplace\/?$/.test(path) ||
    (/^\/marketplace\//.test(path) && !/^\/marketplace\/(you|item|create|inbox|selling|buying|notifications|profile|groups)(\/|$)/.test(path));

  root.BM = { SOFT, norm, parsePrice, parseCard, hasPhrase, matchesQuery, isBait, hiddenReason, median, apply, readUrl, buildUrl, isBrowsePage, splitWords };
  if (typeof module !== 'undefined') module.exports = root.BM;
})(globalThis);
