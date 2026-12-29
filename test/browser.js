// Runs the real extension in Chromium against a stand-in for Facebook's page (not the live site).
const { chromium } = require('playwright'), path = require('path'), os = require('os'), fs = require('fs'), assert = require('assert');
let cut = false; // when set, the page serves one listing at a lower price
const page0 = `<!doctype html><body><span>Austin, Texas · Within 40 mi</span><div id=g></div><script>
const T=['IKEA standing desk','Standing desk frame only','Office chair','Standing desk, walnut top','Uplift V2 standing desk','Bookcase','Standing desk broken motor','Adjustable standing desk 60in','Standing desk converter','Standing desk white','TV stand','FlexiSpot standing desk'];
const P=['$120','$60','$45','$310','$425','$30','$20','$180','$1','$150','$25','$210'];let n=0;
function batch(){for(let i=0;i<12;i++){const k=n++;const a=document.createElement('a');a.href='/marketplace/item/'+(1000+k)+'/?ref=search';a.style='display:block;height:200px';
const hue=k*47%360;const svg='<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><rect width="300" height="300" fill="hsl('+hue+' 30% 65%)"/><rect x="50" y="130" width="200" height="16" fill="hsl('+hue+' 30% 30%)"/><rect x="70" y="146" width="12" height="90" fill="hsl('+hue+' 30% 30%)"/><rect x="218" y="146" width="12" height="90" fill="hsl('+hue+' 30% 30%)"/></svg>';
a.innerHTML='<img alt=""><div><span dir=auto>'+P[i]+'</span>'+(i==3?'<span>$400</span>':'')+'</div><span>'+T[i]+(k>11&&i!=0?' #'+k:'')+'</span><span>'+['Austin, TX','Round Rock, TX','San Antonio, TX','Bastrop, TX'][k%4]+'</span>';a.querySelector('img').src='data:image/svg+xml,'+encodeURIComponent(svg);g.append(a)}}
batch();addEventListener('scroll',()=>{if(n<48&&innerHeight+scrollY>document.body.scrollHeight-300)setTimeout(batch,200)});
</script>`;
(async () => {
  const ext = path.resolve(__dirname, '../extension');
  const c = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), 'bm-')), {
    channel: 'chromium', viewport: { width: 1360, height: 860 }, deviceScaleFactor: 1,
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`] });
  await c.route('**/*', r => r.fulfill({ contentType: 'text/html; charset=utf-8', body: cut ? page0.replaceAll("'$180'", "'$140'") : page0 }));
  c.setDefaultTimeout(8000);
  const p = await c.newPage(), errors = [];
  p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text()));
  const card = p.locator('.card'), text = c => p.locator(c).allTextContents();
  const count = () => card.count(), titles = () => text('.title');
  const settled = async () => { await card.first().waitFor(); await p.waitForTimeout(1200); };
  await p.goto('https://www.facebook.com/marketplace/austin/search/?query=standing%20desk');
  await settled(); await p.waitForTimeout(2500);
  console.log(await p.locator('.info').textContent());
  assert(!(await titles()).some(t => /chair|Bookcase|TV/.test(t)));
  assert.equal((await titles()).filter(t => t === 'IKEA standing desk').length, 1);
  assert.equal(await p.getByLabel('Your location').inputValue(), 'Austin, Texas'); // read from the page
  assert((await text('.dist')).includes('<1 mi') && (await text('.dist')).includes('74 mi'));
  // junk toggle, words, distance, sort
  const a = await count();
  await p.getByRole('button', { name: 'Show junk too' }).click(); assert(await count() > a);
  await p.getByRole('button', { name: 'Hide junk again' }).click(); assert.equal(await count(), a);
  await p.getByLabel('Hide titles containing').fill('broken, frame only'); assert(await count() < a);
  await p.getByLabel('Distance').selectOption('20'); const url = p.url();
  assert((await text('.dist')).every(d => d.startsWith('<') || parseInt(d) <= 20));
  await p.waitForTimeout(500); assert.equal(p.url(), url); // narrowing must not reload
  await p.getByLabel('Max price').fill('200');
  const under = await text('.line b'); assert(under.length && under.every(x => parseInt(x.slice(1)) <= 200));
  await p.getByLabel('Max price').press('Enter'); await p.waitForURL(/maxPrice=200.*radius=32/); await settled();
  assert.equal(await p.getByLabel('Hide titles containing').inputValue(), 'broken, frame only');
  await p.getByLabel('Sort by').selectOption('low');
  const prices = (await text('.line b')).map(x => parseInt(x.slice(1)));
  assert(prices.every((x, i) => !i || x >= prices[i - 1]));
  await p.getByRole('button', { name: 'Save search' }).click();
  // hide + undo, save
  const b = await count(), tool = (i, name) => card.nth(i).getByRole('button', { name });
  await card.nth(1).hover(); await tool(1, 'Hide listing').click(); assert.equal(await count(), b - 1);
  await p.getByRole('button', { name: 'Undo' }).click(); assert.equal(await count(), b);
  await card.first().hover(); await tool(0, 'Save listing').click();
  // a second tab must not lose what the first one saved
  const q = await c.newPage(); await q.goto('https://www.facebook.com/marketplace/search/?query=chair'); await q.locator('.card').first().waitFor();
  await p.bringToFront(); await card.nth(1).hover(); await tool(1, 'Save listing').click();
  await q.bringToFront(); await q.waitForTimeout(300); await q.locator('.card').first().hover();
  await q.locator('.card').first().getByRole('button', { name: 'Save listing' }).click(); await q.close(); await p.bringToFront();
  await p.getByRole('button', { name: 'Saved (4)' }).click(); assert.equal(await count(), 3);
  // new location, new search, saved search
  await p.getByRole('button', { name: 'Back to results' }).click();
  await p.getByLabel('Your location').fill('nowhere'); await p.keyboard.press('Enter');
  await p.getByText('Location not found').waitFor();
  await p.getByLabel('Your location').fill('78602'); await p.getByLabel('Search Marketplace').fill('chair'); await p.getByRole('button', { name: 'Search', exact: true }).click();
  await p.waitForURL(/query=chair.*latitude=30/); await settled(); assert((await titles()).every(t => /chair/.test(t)));
  await p.getByRole('button', { name: /^Saved/ }).click(); await p.getByRole('button', { name: 'standing desk, under $200, 20 mi', exact: true }).click();
  await p.waitForURL(/standing/); await settled(); assert.equal(await p.getByLabel('Distance').inputValue(), '20');
  // price drop since last look
  cut = true; await p.goto('https://www.facebook.com/marketplace/search/?query=standing+desk'); await settled();
  await p.getByLabel('Distance').selectOption(''); await p.waitForTimeout(300);
  assert((await text('.deal')).includes('Price dropped'));
  await p.waitForTimeout(700); await p.reload(); await settled(); // the note must outlive a reload
  assert((await text('.deal')).includes('Price dropped'));
  await p.getByRole('button', { name: 'Facebook view' }).click(); assert(await p.locator('.app').isHidden());
  await p.locator('.pill').click(); assert(await p.locator('.app').isVisible());
  const out = process.argv[2];
  if (out) {
    await p.waitForTimeout(800); await p.screenshot({ path: out + '/wide.png' });
    await p.setViewportSize({ width: 390, height: 800 }); await p.waitForTimeout(300); await p.screenshot({ path: out + '/narrow.png' });
  }
  assert.deepEqual(errors, []); await c.close(); console.log('browser test passed');
})().catch(e => { console.error(e); process.exit(1); });
