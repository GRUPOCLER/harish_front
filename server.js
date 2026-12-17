// Serves the site and proxies data from the backend, so the browser sees a single origin (same as the original demo).
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { createHash, timingSafeEqual } from 'node:crypto'

const BACKEND = (process.env.BACKEND_URL || 'http://localhost:8000').replace(/\/$/, '')
const { APP_USER, APP_PASSWORD } = process.env
if (!!APP_USER !== !!APP_PASSWORD) throw new Error('Set both APP_USER and APP_PASSWORD, or neither.')
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', webp: 'image/webp' }
const SITE = Object.fromEntries(['index.html', 'app.js', 'history.js', 'faculty.js', 'style.css', 'ipade-logo.webp']
  .map(f => ['/' + f, { type: TYPES[f.split('.').pop()], body: readFileSync(new URL('./public/' + f, import.meta.url)) }]))
SITE['/'] = SITE['/index.html']
const DATA_PATHS = /^\/(?:[a-z_]+\.json|exports\/[A-Za-z0-9_]+\.csv)$/
const hash = s => createHash('sha256').update(s).digest()
const credentials = APP_USER && hash('Basic ' + Buffer.from(`${APP_USER}:${APP_PASSWORD}`).toString('base64'))
const HEADERS = { 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'same-origin', 'Cache-Control': 'no-cache' }

createServer(async (req, res) => {
  const send = (status, body, h = {}) => { res.writeHead(status, { ...HEADERS, ...h }); res.end(req.method === 'HEAD' ? undefined : body) }
  try {
    const path = req.url.split('?')[0]
    if (path === '/health') return send(200, 'ok')
    if (!['GET', 'HEAD'].includes(req.method)) return send(405, 'Method not allowed')
    if (credentials && !timingSafeEqual(hash(req.headers.authorization || ''), credentials)) return send(401, 'Login required', { 'WWW-Authenticate': 'Basic realm="IPADE EVA Analytics"' })
    if (Object.hasOwn(SITE, path)) return send(200, SITE[path].body, { 'Content-Type': SITE[path].type })
    if (!DATA_PATHS.test(path)) return send(404, 'Not found')
    const r = await fetch(BACKEND + path, { signal: AbortSignal.timeout(20000) })
    if (!r.ok) return send(r.status === 404 ? 404 : 502, 'Data unavailable')
    send(200, Buffer.from(await r.arrayBuffer()), { 'Content-Type': r.headers.get('content-type') })
  } catch (e) { console.error(e); if (!res.headersSent) send(502, 'Data unavailable') }
}).listen(process.env.PORT || 3000, () => console.log('IPADE EVA Analytics is running'))
