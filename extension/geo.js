// Offline place lookup and distance. Loaded by the background worker, the page script and the tests.
(function (root) {
  const STATES = { alabama: 'AL', alaska: 'AK', arizona: 'AZ', arkansas: 'AR', california: 'CA', colorado: 'CO', connecticut: 'CT', delaware: 'DE', 'district of columbia': 'DC', florida: 'FL', georgia: 'GA', hawaii: 'HI', idaho: 'ID', illinois: 'IL', indiana: 'IN', iowa: 'IA', kansas: 'KS', kentucky: 'KY', louisiana: 'LA', maine: 'ME', maryland: 'MD', massachusetts: 'MA', michigan: 'MI', minnesota: 'MN', mississippi: 'MS', missouri: 'MO', montana: 'MT', nebraska: 'NE', nevada: 'NV', 'new hampshire': 'NH', 'new jersey': 'NJ', 'new mexico': 'NM', 'new york': 'NY', 'north carolina': 'NC', 'north dakota': 'ND', ohio: 'OH', oklahoma: 'OK', oregon: 'OR', pennsylvania: 'PA', 'rhode island': 'RI', 'south carolina': 'SC', 'south dakota': 'SD', tennessee: 'TN', texas: 'TX', utah: 'UT', vermont: 'VT', virginia: 'VA', washington: 'WA', 'west virginia': 'WV', wisconsin: 'WI', wyoming: 'WY', 'puerto rico': 'PR',
    alberta: 'AB', 'british columbia': 'BC', manitoba: 'MB', 'new brunswick': 'NB', 'newfoundland and labrador': 'NL', 'nova scotia': 'NS', ontario: 'ON', 'prince edward island': 'PE', quebec: 'QC', saskatchewan: 'SK', yukon: 'YT', 'northwest territories': 'NT', nunavut: 'NU' };
  const CANADA = new Set(['AB', 'BC', 'MB', 'NB', 'NL', 'NS', 'ON', 'PE', 'QC', 'SK', 'YT', 'NT', 'NU']);

  const plain = s => s.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const cityKey = s => plain(s).replace(/^(city|town|village) of /, '')
    .replace(/\bsaint\b/g, 'st').replace(/\bmount\b/g, 'mt').replace(/\bfort\b/g, 'ft');
  const stateKey = s => { const p = plain(s); return STATES[p] || (p.length === 2 ? p.toUpperCase() : ''); };

  // Each line of the data file: key|lat|lng, where key is "TX/austin", "78701" or "M5V".
  function load(text) {
    const map = new Map();
    for (const line of text.split('\n')) {
      const [k, lat, lng] = line.split('|');
      if (lng) map.set(k, [Number(lat), Number(lng)]);
    }
    return map;
  }
  function locate(map, text) {
    const t = String(text || '').trim();
    const zip = t.match(/^(\d{5})(-\d{4})?$/), postal = t.match(/^([a-z]\d[a-z])\s?(\d[a-z]\d)?$/i);
    if (zip || postal) {
      const at = map.get(zip ? zip[1] : postal[1].toUpperCase());
      return at ? { at, km: !!postal } : null;
    }
    const m = t.match(/^(.+?)(?:,\s*|\s+)([^,\s]+(?:\s[^,]+)?)$/) && (t.includes(',') ? t.split(',') : [t.replace(/\s+\S+$/, ''), t.match(/\S+$/)[0]]);
    const state = m && stateKey(m[1]);
    const at = state && map.get(`${state}/${cityKey(m[0])}`);
    return at ? { at, km: CANADA.has(state) } : null;
  }
  function miles([a, b], [c, d]) {
    const r = Math.PI / 180, h = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2;
    return 7917.5 * Math.asin(Math.sqrt(h));
  }
  root.GEO = { load, locate, miles, cityKey };
  if (typeof module !== 'undefined') module.exports = root.GEO;
})(globalThis);
