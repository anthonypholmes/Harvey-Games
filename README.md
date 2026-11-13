# holmeshouse.co.uk

The website for the Meadow Clubhouse iPad app, served by GitHub Pages from this branch.

- `index.html`: the landing page. Put the App Store link in `APP_STORE_URL` once the app is live.
- `privacy.html` and `support.html`: the privacy policy and support pages linked from App Store Connect.
- `sw.js`: a retired service worker that clears the old offline copy of the games from devices that saved it. Keep it published.
- `404.html`: sends old game links (meadow-maths.html and so on) to the home page.

The games themselves are not on the website. The app's code is on the `app-store` branch.
