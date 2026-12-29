# Better Marketplace

A browser extension that replaces Facebook Marketplace's search page with a cleaner one that has distance, real filters and price-drop notes.

## Install (desktop Chrome, Edge or Brave)

1. On GitHub, click **Code**, then **Download ZIP**, and unzip it somewhere you will keep it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and pick the `extension` folder.
4. Log in to Facebook, then click **Better Marketplace** under the puzzle-piece icon.

To update, replace the folder with a new download and click the reload arrow on `chrome://extensions`.

## Using it

- **Near**: type a ZIP code or "City, ST". Until you do, it uses the location shown on Facebook's page if it can read it. US and Canada only.
- **Distance** is a straight line to the centre of the listing's town, because that is all Facebook shows in results. Expect it to be a few miles off.
- **Search for either word** with "or": `couch or sofa`.
- Off-topic results, fake prices, reposts and listings outside your area are filtered out. **Show junk too** brings them back.
- **Facebook view** switches to the normal page.

## How it works

It reads the listings Facebook has loaded into your own page and loads more as you scroll.
Settings, saved listings and your location stay in this browser; location and radius are sent only to Facebook, as part of its own search address.
Price sorting covers the listings loaded so far.

Facebook's terms restrict automated data collection. This only acts on pages you open, but use it at your own discretion.
If Facebook changes its page layout, `parseCard` in `extension/core.js` and `harvest` in `extension/app.js` are the places to fix.

Town locations come from [GeoNames](https://www.geonames.org) (CC BY 4.0) and the [zipcodes](https://www.npmjs.com/package/zipcodes) package (BSD), combined by `tools/build-places.js`.

## Tests

    node --test test/core.test.js
    node test/browser.js        # needs Playwright; uses a stand-in page, not live Facebook
