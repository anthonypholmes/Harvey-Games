# holmeshouse.co.uk

The website for the Meadow Clubhouse app, served by GitHub Pages from this branch once it is merged into `main`.

- `index.html`: the landing page. Every App Store button uses `APP_STORE_URL` (near the bottom of the file); set it to `''` to show "Coming soon" instead. Safari's App Store banner uses the Apple ID (6833979390) in the `apple-itunes-app` line near the top.
- `img/`: the iPhone screenshots (from `docs/screenshots/iphone/` on `app-store`, made smaller) and `og.jpg`, the picture shown when the link is shared.
- `fonts/`: Fredoka and Nunito, under the SIL Open Font License. The page makes no requests to other websites.
- `privacy.html` and `support.html`: the privacy policy and support pages linked from App Store Connect.
- `sw.js`: a retired service worker. It clears the old offline copy of the games from devices that saved it to the Home Screen. Keep it published.
- `404.html`: sends old game links (meadow-maths.html and so on) to the home page.

The games themselves are not on the website. The app's code is on the `app-store` branch.
