# mobile

Sales app for phones: units, holds and bookings, leads and site visits. A web app that agents can
add to their home screen (needs https). React + Vite. Talks only to the BFF.

To just run it, see [bff/README.md](../bff/README.md#first-run).

## Development

```bash
npm install
npm run dev     # http://localhost:5173, forwards /api to the BFF on port 4000
npm test
npm run build
```

Not included yet: offline use, push notifications.
