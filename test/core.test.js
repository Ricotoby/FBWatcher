const test = require('node:test'), assert = require('node:assert');
const B = require('../extension/core.js');
const G = require('../extension/geo.js');
const f = { exclude: '', within: '', raw: false, sort: '' };
const ctx = { query: '', hidden: {}, seen: {} };
const mk = (id, title, price, x) => ({ id, title, price, was: null, ...x });
test('prices', () => {
  const p = t => B.parsePrice(t)?.price;
  assert.equal(p('$1,200'), 1200); assert.equal(p('1.200 €'), 1200); assert.equal(p('CA$45'), 45);
  assert.equal(p('£12.50'), 12.5); assert.equal(p('1 200 kr'), 1200); assert.equal(p('Free'), 0);
  assert.deepEqual(B.parsePrice('$120$150'), { price: 120, was: 150, label: '$120' });
  for (const t of ['2015 Toyota Tacoma', '$50 desk', 'Austin, TX', '120K miles', 'iPhone 13']) assert.equal(p(t), undefined, t);
});
test('cards', () => {
  const c = B.parseCard('1', ['Just listed', '$9,500', '$11,000', '2009 Honda Civic', 'Austin, TX', '120K miles'], 'x');
  assert.deepEqual([c.price, c.was, c.title, c.place, c.extra], [9500, 11000, '2009 Honda Civic', 'Austin, TX', '120K miles']);
});
test('matching', () => {
  assert(B.matchesQuery('Mac Book Pro 13"', 'macbook pro')); assert(B.matchesQuery('Road bikes', 'bike'));
  assert(B.matchesQuery('GTX 1080', 'gtx1080')); assert(!B.matchesQuery('Carpet', 'car'));
  assert(!B.matchesQuery('2013 iPhone', 'iphone 13'));
  assert(B.hasPhrase('Phone cases', 'case')); assert(!B.hasPhrase('Bookcase', 'case'));
});
test('or, generic titles', () => {
  assert(B.matchesQuery('Grey sofa', 'couch or sofa')); assert(!B.matchesQuery('Grey chair', 'couch or sofa'));
  assert.equal(B.apply([mk(1, 'Desk', 50), mk(2, 'Desk', 50)], f, ctx).list.length, 2);
});
test('filter, dedupe, sort', () => {
  const r = B.apply([mk(1, 'Oak desk large', 100, { dist: 9 }), mk(2, 'oak desk, LARGE', 100, { dist: 3 }), mk(3, 'Desk oak', 40), mk(4, 'Desk', 1), mk(5, 'Chair', 5), mk(6, 'Desk broken', 9), mk(7, 'Desk', 50, { outside: true })],
    { ...f, exclude: 'broken', sort: 'low' }, { ...ctx, query: 'desk' });
  assert.deepEqual(r.list.map(i => [i.id, i.copies]), [[3, 1], [2, 2]]);
  assert.deepEqual(r.reasons, { bait: 1, offTopic: 1, excluded: 1, outside: 1 });
});
test('distance and raw', () => {
  const ids = (x, list) => B.apply(list, { ...f, ...x }, { ...ctx, query: 'desk' }).list.map(i => i.id);
  const list = [mk(1, 'Desk a', 90, { dist: 30 }), mk(2, 'Desk b', 90, { dist: 4, outside: true }), mk(3, 'Desk c', 90, { dist: null }), mk(4, 'Sofa', 90, { dist: 2 })];
  assert.deepEqual(ids({ within: '10', sort: 'near' }, list), [2, 3]);
  assert.deepEqual(ids({}, list), [1, 3]);
  assert.deepEqual(ids({ raw: true, within: '10' }, list), [2, 3, 4]);
});
test('places', () => {
  const m = G.load(require('fs').readFileSync(__dirname + '/../extension/data/places.txt', 'utf8'));
  const at = p => G.locate(m, p)?.at, d = (a, b) => Math.round(G.miles(at(a), at(b)));
  assert(Math.abs(d('Austin, TX', 'San Antonio, Texas') - 74) < 3); assert(d('10001', 'New York, NY') < 8);
  assert(d('Los Angeles, CA', '90012') < 8); assert(d('Chicago, IL', '60601') < 8); assert(d('Saint Louis, MO', 'st louis mo') === 0);
  assert(G.locate(m, 'M5V 2T6').km); assert.equal(at('London, United Kingdom'), undefined); assert.equal(at(''), undefined);
});
test('urls', () => {
  const u = B.buildUrl({ ...B.readUrl('https://www.facebook.com/marketplace/austin/search?query=desk'), max: '90' });
  assert.equal(u, 'https://www.facebook.com/marketplace/austin/search/?query=desk&maxPrice=90&exact=false');
  assert.equal(B.readUrl('https://www.facebook.com/marketplace/search/?query=x').place, '');
  assert(B.isBrowsePage('/marketplace/')); assert(!B.isBrowsePage('/marketplace/item/12/'));
});
