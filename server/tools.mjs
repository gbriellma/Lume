import fs from 'node:fs'
import path from 'node:path'
import { check, store, safe } from './files.mjs'
import { run } from './compiler.mjs'

export function documentTools(base, b) {
  const { p, name } = b
  return {
    lint: async () => {
      check(typeof b.text === 'string' && b.text.length <= 5e6)
      const r = await run('chktex', ['-q', '-I0', '-f%l:%c:%n:%m\n'], store(p), b.text, 25000)
      check(r.ok || r.out.trim(), r.err || 'ChkTeX')
      return { lines: r.out.split(/\r?\n/).filter(Boolean) }
    },
    eps: async () => {
      check(/\.eps$/i.test(name))
      const tmp = fs.mkdtempSync(path.join(store(p), 'eps-'))
      try {
        fs.copyFileSync(safe(base, name), path.join(tmp, 'image.eps'))
        const r = await run(
          'rungs',
          [
            '-dSAFER',
            '-dBATCH',
            '-dNOPAUSE',
            '-dEPSCrop',
            '-dMaxBitmap=64000000',
            '-r150',
            '-sDEVICE=pngalpha',
            '-sOutputFile=image.png',
            'image.eps',
          ],
          tmp,
          null,
          25000,
        )
        check(r.ok && fs.existsSync(path.join(tmp, 'image.png')), r.err || 'Ghostscript')
        return { base64: fs.readFileSync(path.join(tmp, 'image.png')).toString('base64') }
      } finally {
        fs.rmSync(tmp, { recursive: true, force: true })
      }
    },
    format: async () => {
      const r = await run('latexindent', ['-n', '-g=indent.log', '-'], store(p), b.text, 30000)
      check(r.ok && r.out.trim(), r.err || 'latexindent falhou')
      return { text: r.out }
    },
    search: async () => {
      const url =
        'https://api.crossref.org/works' +
        (b.doi
          ? '/' + encodeURIComponent(b.doi.replace(/^https?:\/\/doi.org\//, ''))
          : '?rows=10&query.bibliographic=' + encodeURIComponent(b.q))
      const r = await fetch(url, { signal: AbortSignal.timeout(20000) })
      check(r.ok, 'Crossref • ' + r.status)
      const { message } = await r.json()
      return b.doi ? [message] : message.items
    },
  }
}
