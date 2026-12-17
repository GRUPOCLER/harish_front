// Serves the site and proxies the API, so the browser sees a single origin. The dashboard opens only with a valid session.
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'

const BACKEND = (process.env.BACKEND_URL || 'http://localhost:8000').replace(/\/$/, '')
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', webp: 'image/webp' }
const file = f => ({ type: TYPES[f.split('.').pop()], body: readFileSync(new URL('./public/' + f, import.meta.url)) })
const SITE = Object.fromEntries(['app.js', 'history.js', 'faculty.js', 'account.js', 'login.js', 'style.css', 'account.css', 'ipade-logo.webp'].map(f => ['/' + f, file(f)]))
const PAGE = file('index.html'), LOGIN = file('login.html')
const PROXIED = /^\/(?:[a-z_]+\.json|exports\/[A-Za-z0-9_]+\.csv|api\/[A-Za-z0-9/_-]+)$/
const HEADERS = { 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'same-origin', 'Cache-Control': 'no-cache' }
const MAX_BODY = 64 * 1024

async function readBody(req) {
  const parts = []; let size = 0
  for await (const p of req) { size += p.length; if (size > MAX_BODY) return null; parts.push(p) }
  return Buffer.concat(parts)
}

createServer(async (req, res) => {
  const send = (status, body, h = {}) => { res.writeHead(status, { ...HEADERS, ...h }); res.end(req.method === 'HEAD' ? undefined : body) }
  const backend = (path, options = {}) => fetch(BACKEND + path, { ...options, redirect: 'manual', signal: AbortSignal.timeout(30000) })
  const cookie = req.headers.cookie ? { cookie: req.headers.cookie } : {}
  try {
    const path = req.url.split('?')[0]
    if (path === '/health') return send(200, 'ok')
    if (PROXIED.test(path)) {
      const headers = { ...cookie, 'x-client-address': String(req.headers['x-real-ip'] || req.socket.remoteAddress) }
      for (const h of ['content-type', 'sec-fetch-site']) if (req.headers[h]) headers[h] = req.headers[h]
      const body = ['GET', 'HEAD'].includes(req.method) ? undefined : await readBody(req)
      if (body === null) return send(413, 'Too large')
      const r = await backend(path, { method: req.method, headers, body })
      const out = { 'Cache-Control': 'private, no-store', 'Content-Type': r.headers.get('content-type') || 'text/plain' }
      if (r.headers.getSetCookie().length) out['Set-Cookie'] = r.headers.getSetCookie()
      return send(r.status, Buffer.from(await r.arrayBuffer()), out)
    }
    if (!['GET', 'HEAD'].includes(req.method)) return send(405, 'Method not allowed')
    if (Object.hasOwn(SITE, path)) return send(200, SITE[path].body, { 'Content-Type': SITE[path].type })
    if (['/', '/index.html', '/login'].includes(path)) {
      const r = cookie.cookie ? await backend('/api/me', { headers: cookie }) : { status: 401 }
      if (r.status !== 200 && r.status !== 401) return send(502, 'Service unavailable. Try again in a moment.')
      const signedIn = r.status === 200
      if (path === '/login') return signedIn ? send(302, '', { Location: '/' }) : send(200, LOGIN.body, { 'Content-Type': LOGIN.type })
      return signedIn ? send(200, PAGE.body, { 'Content-Type': PAGE.type }) : send(302, '', { Location: '/login' })
    }
    send(404, 'Not found')
  } catch (e) { console.error(e); if (!res.headersSent) send(502, 'Service unavailable. Try again in a moment.') }
}).listen(process.env.PORT || 3000, () => console.log('IPADE EVA Analytics is running'))
