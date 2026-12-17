# IPADE EVA Analytics - frontend

Replica of the original demo, made at its owner's request. `public/` holds the original files unchanged; the only edit is in `index.html`, where a script injected by the previous host was removed.

`server.js` (Node, no dependencies) serves the site and fetches data from `harish_back`.

## Railway
1. Deploy `harish_back` first and generate its domain.
2. Create a service from this repo with `BACKEND_URL` set to the backend domain.
3. Generate this service's domain.
4. Optional: set `APP_USER` and `APP_PASSWORD` to require a login.

## Local
```
BACKEND_URL=http://localhost:8000 npm start   # http://localhost:3000
```
