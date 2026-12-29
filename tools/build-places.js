// Rebuilds extension/data/places.txt from the npm packages "zipcodes" and "cities.json".
// Usage: node tools/build-places.js <zipcodes dir> <cities.json dir>
const fs = require('fs'), path = require('path');
const { cityKey, miles } = require('../extension/geo.js');
const [zipDir, cityDir] = process.argv.slice(2).map(p => path.resolve(p));
const CA = { '01': 'AB', '02': 'BC', '03': 'MB', '04': 'NB', '05': 'NL', '07': 'NS', '08': 'ON', '09': 'PE', 10: 'QC', 11: 'SK', 12: 'YT', 13: 'NT', 14: 'NU' };
const out = new Map(), sums = new Map();
for (const file of ['codes.js', 'codesCanada.js'])
  for (const [zip, z] of Object.entries(require(path.join(zipDir, 'lib', file)).codes)) {
    const at = [Number(z.latitude), Number(z.longitude)];
    if (!at[0] || !at[1]) continue;
    out.set(zip, at);
    const k = `${z.state}/${cityKey(z.city)}`, s = sums.get(k) || [];
    s.push(at); sums.set(k, s);
  }
// Median, because a few ZIP records have badly wrong coordinates.
const mid = v => v.sort((a, b) => a - b)[v.length >> 1];
const middle = new Map([...sums].map(([k, s]) => [k, [mid(s.map(x => x[0])), mid(s.map(x => x[1]))]]));
for (const [k, at] of middle) out.set(k, at);
// GeoNames has better town centres. Where one name occurs twice in a state, keep the one nearest its ZIP codes.
const best = new Map();
for (const c of JSON.parse(fs.readFileSync(path.join(cityDir, 'cities.json')))) {
  const st = c.country === 'US' ? c.admin1 : c.country === 'CA' ? CA[c.admin1] : null;
  if (!st) continue;
  const k = `${st}/${cityKey(c.name)}`, at = [Number(c.lat), Number(c.lng)];
  const d = middle.has(k) ? miles(middle.get(k), at) : 0;
  if (d < 25 && !(best.get(k) <= d)) { best.set(k, d); out.set(k, at); }
}
const text = [...out].map(([k, [a, b]]) => `${k}|${a.toFixed(3)}|${b.toFixed(3)}`).join('\n');
fs.writeFileSync(path.join(__dirname, '../extension/data/places.txt'), text);
console.log(out.size, 'places,', text.length, 'bytes');
