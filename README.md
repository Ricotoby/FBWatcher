# Better Marketplace

A browser extension that replaces Facebook Marketplace's search page with a stricter, filterable one.

## Install (desktop Chrome, Edge or Brave)

1. On GitHub, click **Code**, then **Download ZIP**, and unzip it somewhere you will keep it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and pick the `extension` folder.
4. Log in to Facebook, then click **Better Marketplace** under the puzzle-piece icon.

To update, replace the folder with a new download and click the reload arrow on `chrome://extensions`.

To change location or radius, click **Facebook view**, set it there, then return with the **Better Marketplace** button.

## How it works

It reads the listings Facebook has loaded into your own page and loads more as you scroll.
It sends nothing anywhere: settings and saved listings stay in this browser.
Sorting by price covers the listings loaded so far.

Facebook's terms restrict automated data collection. This only acts on pages you open, but use it at your own discretion.
If Facebook changes its page layout, `parseCard` in `extension/core.js` and `harvest` in `extension/app.js` are the places to fix.

## Tests

    node --test test/core.test.js
    node test/browser.js        # needs Playwright; uses a stand-in page, not live Facebook
