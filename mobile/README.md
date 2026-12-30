# mobile

Sales app for phones: home, units, bookings and payments, leads and site visits. A web app that agents can
add to their home screen (needs https). React + Vite. Talks only to the BFF.

To just run it, see [bff/README.md](../bff/README.md#first-run).

## Development

```bash
npm install
npm run dev     # http://localhost:5173, forwards /api to the BFF on port 4000
npm test
npm run build
```

## Offline and notifications

Both need https, or `localhost`. Neither works over `http://192.168…`.

- `public/sw.js` lets the app open without signal and shows notifications. It is
  installed only by the built app, not by `npm run dev`.
- `src/offline.ts` keeps the last answer of each list for 24 hours. Reading only.
  It is removed on sign-out.
- On iPhones, notifications work only after adding the app to the home screen.
