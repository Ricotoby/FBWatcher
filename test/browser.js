// Runs the real extension in Chromium against a stand-in for Facebook's page (not the live site).
const { chromium } = require('playwright'), path = require('path'), os = require('os'), fs = require('fs'), assert = require('assert');
const page0 = `<!doctype html><body><div id=g></div><script>
const T=['IKEA standing desk','Standing desk frame only','Office chair','Standing desk, walnut top','Uplift V2 standing desk','Bookcase','Standing desk broken motor','Adjustable standing desk 60in','Standing desk converter','Standing desk white','TV stand','FlexiSpot standing desk'];
const P=['$120','$60','$45','$310','$425','$30','$20','$180','$1','$150','$25','$210'];let n=0;
function batch(){for(let i=0;i<12;i++){const k=n++;const a=document.createElement('a');a.href='/marketplace/item/'+(1000+k)+'/?ref=search';a.style='display:block;height:200px';
const hue=k*47%360;const svg='<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><rect width="300" height="300" fill="hsl('+hue+' 30% 65%)"/><rect x="50" y="130" width="200" height="16" fill="hsl('+hue+' 30% 30%)"/><rect x="70" y="146" width="12" height="90" fill="hsl('+hue+' 30% 30%)"/><rect x="218" y="146" width="12" height="90" fill="hsl('+hue+' 30% 30%)"/></svg>';
a.innerHTML='<img alt=""><div><span dir=auto>'+P[i]+'</span>'+(i==3?'<span>$400</span>':'')+'</div><span>'+T[i]+(k>11&&i!=0?' #'+k:'')+'</span><span>Austin, TX</span>';a.querySelector('img').src='data:image/svg+xml,'+encodeURIComponent(svg);g.append(a)}}
batch();addEventListener('scroll',()=>{if(n<48&&innerHeight+scrollY>document.body.scrollHeight-300)setTimeout(batch,200)});
</script>`;
(async () => {
  const ext = path.resolve(__dirname, '../extension');
  const c = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), 'bm-')), {
    channel: 'chromium', viewport: { width: 1360, height: 860 }, deviceScaleFactor: 1,
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`] });
  await c.route('**/*', r => r.fulfill({ contentType: 'text/html', body: page0 }));
  const p = await c.newPage(), errors = [];
  p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text()));
  const count = async () => parseInt(await p.locator('.count').textContent());
  await p.goto('https://www.facebook.com/marketplace/austin/search/?query=standing%20desk');
  await p.waitForSelector('.card'); await p.waitForTimeout(9000);
  console.log(await p.locator('.count').textContent(), '|', await p.locator('.info, .hint').allTextContents().then(a => a.find(x => /loaded/.test(x))));
  const titles = () => p.locator('.title').allTextContents();
  assert(!(await titles()).some(t => /chair|Bookcase|TV/.test(t)));
  assert.equal((await titles()).filter(t => t === 'IKEA standing desk').length, 1);
  const a = await count();
  await p.getByLabel('Hide titles containing').fill('broken, frame only'); assert(await count() < a);
  await p.getByLabel('Max price').fill('200'); await p.waitForTimeout(200);
  await p.getByLabel('Sort by').selectOption('low');
  const prices = (await p.locator('.price').allTextContents()).map(x => parseInt(x.slice(1)));
  assert(prices.length && prices.every((x, i) => x <= 200 && (!i || x >= prices[i - 1])));
  await p.getByRole('button', { name: 'Save this search' }).click();
  await p.locator('.card').first().hover(); await p.locator('.card').first().getByRole('button', { name: 'Save' }).click();
  const b = await count(); await p.locator('.card').nth(1).hover(); await p.locator('.card').nth(1).getByRole('button', { name: 'Hide' }).click();
  assert.equal(await count(), b - 1);
  await p.getByLabel('Max price').press('Enter'); await p.waitForURL(/maxPrice=200/); await p.waitForSelector('.card');
  assert.equal(await p.getByLabel('Hide titles containing').inputValue(), 'broken, frame only');
  await p.getByLabel('Search Marketplace').fill('chair'); await p.keyboard.press('Enter'); await p.waitForURL(/query=chair&exact/);
  await p.waitForSelector('.card'); assert((await titles()).every(t => /chair/.test(t)));
  await p.getByRole('button', { name: 'standing desk, under 200', exact: true }).click(); await p.waitForURL(/standing/); await p.waitForSelector('.card');
  await p.getByRole('button', { name: 'Saved listings (1)' }).click(); assert.equal(await p.locator('.card').count(), 1);
  await p.getByRole('button', { name: 'Back to results' }).click();
  await p.getByRole('button', { name: 'Facebook view' }).click(); assert(await p.locator('.app').isHidden());
  await p.locator('.pill').click(); assert(await p.locator('.app').isVisible());
  await p.getByLabel('Max price').fill(''); await p.getByLabel('Sort by').selectOption('high'); await p.waitForTimeout(800);
  const out = process.argv[2];
  if (out) {
    await p.screenshot({ path: out + '/wide.png' });
    await p.setViewportSize({ width: 390, height: 800 }); await p.waitForTimeout(300); await p.screenshot({ path: out + '/narrow.png' });
  }
  assert.deepEqual(errors, []); await c.close(); console.log('browser test passed');
})().catch(e => { console.error(e); process.exit(1); });
