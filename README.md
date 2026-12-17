# IPADE EVA Analytics - frontend

Replica of the original demo, made at its owner's request, with sign-in and administration added.

- `app.js`, `history.js`, `faculty.js`, `style.css`: original files, unchanged.
- `login.*`, `account.*`: sign-in, account menu, data editor, change history and users.
- `server.js` (Node, no dependencies): serves the site and proxies the API of `harish_back`. The dashboard opens only with a valid session.

## Railway
Create a service from this repo, set `BACKEND_URL` (see `.env.example`) and generate its domain. `harish_back` does not need a public domain.

## Local
```
BACKEND_URL=http://localhost:8000 npm start   # http://localhost:3000
```
