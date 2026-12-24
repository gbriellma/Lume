import { useEffect, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { X } from 'lucide-react'
import { api } from './shared/api'
import { usePref } from './shared/usePref'
import { Studio } from './workspace/Studio'
import { sample } from './workspace/constants'
import '@fontsource-variable/inter/index.css'
import '@fontsource/jetbrains-mono/latin-400.css'
import '@fontsource/jetbrains-mono/latin-500.css'
import 'katex/dist/katex.min.css'
import './styles/style.css'
import './styles/panels.css'
import './styles/extras.css'
function App() {
  const [env, setEnv] = useState<any>({ projects: [], templates: [] }),
    [p, project] = usePref('project', sample),
    [lang, language] = usePref('lang', 'pt'),
    [theme, setTheme] = usePref('theme', 'light'),
    [accent, color] = usePref('accent', '#6846e8'),
    [stars, star] = usePref<string[]>('stars', []),
    [notice, setNotice] = useState('')
  const t = (pt, en) => (lang === 'pt' ? pt : en)
  const timer = useRef<any>(0)
  function toast(msg) {
    clearTimeout(timer.current)
    setNotice(msg)
    timer.current = setTimeout(() => setNotice(''), 5200)
  }
  async function init() {
    const r = await api('init')
    setEnv(r)
    if (!r.projects.includes(p) && r.projects.length) project(r.projects[0])
    return r
  }
  useEffect(() => {
    function error(e) {
      toast(e.reason?.message || String(e.reason))
      e.preventDefault()
    }
    window.addEventListener('unhandledrejection', error)
    init()
    return () => window.removeEventListener('unhandledrejection', error)
  }, [])
  useEffect(() => {
    document.documentElement.lang = lang
    document.title = p + ' • Lume'
    document.body.dataset.theme = theme
    document.body.style.setProperty('--accent', theme === 'dark' && accent === '#6846e8' ? '#aa94ff' : accent)
  }, [theme, lang, p, accent])
  return (
    <>
      {env.projects.includes(p) && (
        <Studio
          key={p}
          {...{
            p,
            project,
            env,
            init,
            lang,
            language,
            t,
            theme,
            setTheme,
            accent,
            color,
            stars,
            star,
            toast,
          }}
        />
      )}
      {notice && (
        <button className="toast" onClick={() => setNotice('')}>
          {notice}
          <X size={16} />
        </button>
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
