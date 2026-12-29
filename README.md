# Better Marketplace

A browser extension that replaces Facebook Marketplace's search page with a stricter, filterable one.

## Run with Docker

    docker compose up -d --build
    docker compose logs marketplace

Open the `http://localhost:6080/...` link printed in the log (it includes the password), then log in to Facebook in the window that appears. Facebook requires a login to search Marketplace. The login is kept in a Docker volume, so you only do it once.

- Paste into the window with the clipboard panel in the tab on the left edge.
- Stop: `docker compose down`. Also forget the login and saved listings: `docker compose down -v`.
- The page is reachable only from this computer. Do not expose port 6080: anyone who opens it is using your Facebook account.
- Chromium runs with `--no-sandbox` because Docker's defaults block its sandbox. The container has no root and no capabilities, but use it only for Facebook.

## Or install as an extension (desktop Chrome, Edge or Brave)

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and pick the `extension` folder.
3. Log in to Facebook, then click the extension's icon.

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
