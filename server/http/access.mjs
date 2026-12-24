export function configureAccess(web, port) {
  web.disable('x-powered-by')
  web.use((req, res, next) => {
    const host = req.headers.host
    if (
      !['127.0.0.1:' + port, 'localhost:' + port].includes(host) ||
      (req.headers.origin && req.headers.origin !== 'http://' + host) ||
      (req.headers['sec-fetch-site'] === 'cross-site' && req.path.startsWith('/api'))
    )
      return res.sendStatus(403)
    res
      .set('X-Content-Type-Options', 'nosniff')
      .set('Cross-Origin-Resource-Policy', 'same-origin')
      .set('Referrer-Policy', 'no-referrer')
    if (req.path.startsWith('/api'))
      res.set('Cache-Control', 'no-store').set('Content-Security-Policy', "default-src 'none'; sandbox")
    else
      res.set(
        'Content-Security-Policy',
        "default-src 'self'; font-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; worker-src 'self' blob:; script-src 'self' 'wasm-unsafe-eval'; frame-ancestors 'none'; object-src 'none'",
      )
    next()
  })
}
