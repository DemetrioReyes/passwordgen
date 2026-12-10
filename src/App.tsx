import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react'
import {
  type CharKind,
  type CharsetKey,
  type PasswordOptions,
  charKind,
  crackTime,
  entropyBits,
  generatePassword,
  strengthFromEntropy,
} from './lib/password'

const CHARSETS: { key: CharsetKey; label: string; glyph: string }[] = [
  { key: 'uppercase', label: 'Mayúsculas', glyph: 'AZ' },
  { key: 'lowercase', label: 'Minúsculas', glyph: 'az' },
  { key: 'numbers', label: 'Números', glyph: '09' },
  { key: 'symbols', label: 'Símbolos', glyph: '#&' },
]

const PRESETS = [8, 12, 16, 24, 32]
const MIN_LENGTH = 4
const MAX_LENGTH = 64

const DEFAULT_OPTIONS: PasswordOptions = {
  length: 16,
  uppercase: true,
  lowercase: true,
  numbers: true,
  symbols: true,
  excludeAmbiguous: false,
}

const KIND_COLOR: Record<CharKind, string> = {
  letter: 'text-ink',
  number: 'text-cobalt',
  symbol: 'text-tangerine',
}

const STRENGTH_BG = ['bg-white', 'bg-tangerine', 'bg-yellow-300', 'bg-lime', 'bg-lime']

export default function App() {
  const [options, setOptions] = useState<PasswordOptions>(DEFAULT_OPTIONS)
  const [password, setPassword] = useState(() => generatePassword(DEFAULT_OPTIONS))
  const [generation, setGeneration] = useState(0)
  const [copied, setCopied] = useState(false)
  const [history, setHistory] = useState<string[]>([])
  const copiedTimer = useRef<number | undefined>(undefined)

  const bits = useMemo(() => entropyBits(options), [options])
  const strength = strengthFromEntropy(bits)
  const activeCount = CHARSETS.filter(({ key }) => options[key]).length

  const regenerate = (opts: PasswordOptions = options) => {
    setPassword(generatePassword(opts))
    setGeneration((g) => g + 1)
    setCopied(false)
  }

  const update = <K extends keyof PasswordOptions>(key: K, value: PasswordOptions[K]) => {
    const next = { ...options, [key]: value }
    setOptions(next)
    regenerate(next)
  }

  const copy = async (value = password) => {
    if (!value) return
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      return
    }
    if (value === password) {
      setCopied(true)
      window.clearTimeout(copiedTimer.current)
      copiedTimer.current = window.setTimeout(() => setCopied(false), 1600)
    }
    setHistory((h) => [value, ...h.filter((p) => p !== value)].slice(0, 5))
  }

  // Atajos de teclado: R = regenerar, C = copiar
  const shortcuts = useRef({ regenerate, copy })
  useEffect(() => {
    shortcuts.current = { regenerate, copy }
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.target instanceof Element && e.target.closest('input, textarea')) return
      const k = e.key.toLowerCase()
      if (k === 'r') shortcuts.current.regenerate()
      if (k === 'c') shortcuts.current.copy()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const fill = ((options.length - MIN_LENGTH) / (MAX_LENGTH - MIN_LENGTH)) * 100

  return (
    <main className="min-h-screen font-sans text-ink px-4 py-10 sm:py-16">
      <div className="mx-auto w-full max-w-2xl">
        {/* Encabezado */}
        <header className="mb-8 flex items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted">Herramienta · v2</p>
            <h1 className="mt-1 text-4xl font-bold leading-none tracking-tight sm:text-5xl">
              Pass<span className="bg-lime px-1 border-2 border-ink">gen</span>
            </h1>
          </div>
          <p className="hidden max-w-[14rem] text-right text-sm text-muted sm:block">
            Contraseñas aleatorias, generadas en tu navegador.
          </p>
        </header>

        {/* Contraseña */}
        <section className="rounded-2xl border-2 border-ink bg-white shadow-hard">
          <div className="flex items-center justify-between border-b-2 border-ink px-5 py-2.5">
            <span className="font-mono text-xs uppercase tracking-widest text-muted">Tu contraseña</span>
            <div className="flex items-center gap-3 font-mono text-[11px] text-muted">
              <Legend color="bg-ink" label="letras" />
              <Legend color="bg-cobalt" label="números" />
              <Legend color="bg-tangerine" label="símbolos" />
            </div>
          </div>

          <output
            key={generation}
            aria-live="polite"
            className="animate-pop block min-h-[5.5rem] px-5 py-6 font-mono text-2xl font-medium leading-relaxed break-all sm:text-3xl"
          >
            {password ? (
              [...password].map((c, i) => (
                <span key={i} className={KIND_COLOR[charKind(c)]}>
                  {c}
                </span>
              ))
            ) : (
              <span className="text-base text-muted">Activa al menos un tipo de carácter ↓</span>
            )}
          </output>

          <div className="grid grid-cols-[1fr_auto] gap-3 border-t-2 border-ink p-3">
            <button
              type="button"
              onClick={() => copy()}
              disabled={!password}
              className={`btn ${copied ? 'bg-lime' : 'bg-ink text-white'}`}
            >
              {copied ? '✓ Copiada' : 'Copiar'}
              <Kbd dark={!copied}>C</Kbd>
            </button>
            <button
              type="button"
              onClick={() => regenerate()}
              disabled={activeCount === 0}
              aria-label="Generar otra contraseña"
              className="btn bg-white"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
                <path d="M21 3v5h-5" />
              </svg>
              <span className="hidden sm:inline">Otra</span>
              <Kbd>R</Kbd>
            </button>
          </div>
        </section>

        {/* Fortaleza */}
        <section className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-[1.4fr_1fr_1fr]">
          <div className={`col-span-2 rounded-2xl border-2 border-ink p-4 shadow-hard transition-colors sm:col-span-1 ${STRENGTH_BG[strength.level]}`}>
            <p className="font-mono text-xs uppercase tracking-widest">Fortaleza</p>
            <p className="mt-1 text-2xl font-bold">{strength.label}</p>
            <div className="mt-3 flex gap-1.5">
              {[1, 2, 3, 4].map((i) => (
                <span
                  key={i}
                  className={`h-2 flex-1 rounded-full border-2 border-ink ${i <= strength.level ? 'bg-ink' : 'bg-white/60'}`}
                />
              ))}
            </div>
          </div>
          <Stat label="Entropía" value={bits ? `${bits}` : '—'} suffix="bits" />
          <Stat label="Descifrarla" value={crackTime(bits)} small />
        </section>

        {/* Ajustes */}
        <section className="mt-5 rounded-2xl border-2 border-ink bg-white p-5 shadow-hard sm:p-6">
          <div className="flex items-baseline justify-between">
            <label htmlFor="length" className="text-lg font-bold">Longitud</label>
            <span className="font-mono text-4xl font-bold tabular-nums">{String(options.length).padStart(2, '0')}</span>
          </div>
          <input
            id="length"
            type="range"
            min={MIN_LENGTH}
            max={MAX_LENGTH}
            value={options.length}
            onChange={(e) => update('length', Number(e.target.value))}
            style={{ '--fill': `${fill}%` } as CSSProperties}
            className="range mt-4 w-full cursor-pointer"
          />
          <div className="mt-4 flex flex-wrap gap-2">
            {PRESETS.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => update('length', n)}
                aria-pressed={options.length === n}
                className={`chip ${options.length === n ? 'bg-ink text-white' : 'bg-white hover:bg-paper'}`}
              >
                {n}
              </button>
            ))}
          </div>

          <hr className="my-6 border-t-2 border-dashed border-ink/20" />

          <h2 className="text-lg font-bold">Caracteres</h2>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {CHARSETS.map(({ key, label, glyph }) => {
              const on = options[key]
              return (
                <button
                  key={key}
                  type="button"
                  role="switch"
                  aria-checked={on}
                  onClick={() => update(key, !on)}
                  className={`group relative flex flex-col items-start rounded-xl border-2 border-ink p-3 text-left transition-all ${
                    on
                      ? 'bg-lime shadow-hard-sm -translate-x-0.5 -translate-y-0.5'
                      : 'bg-white text-ink/60 hover:bg-paper'
                  }`}
                >
                  <span className="font-mono text-2xl font-bold">{glyph}</span>
                  <span className="mt-1 text-sm font-medium">{label}</span>
                  <span
                    className={`absolute right-3 top-3 grid h-5 w-5 place-items-center rounded-md border-2 border-ink text-xs font-bold ${
                      on ? 'bg-ink text-lime' : 'bg-white'
                    }`}
                    aria-hidden
                  >
                    {on ? '✓' : ''}
                  </span>
                </button>
              )
            })}
          </div>

          <label className="mt-4 flex cursor-pointer items-center justify-between gap-4 rounded-xl border-2 border-ink px-4 py-3 hover:bg-paper">
            <span>
              <span className="block font-medium">Evitar caracteres ambiguos</span>
              <span className="font-mono text-xs text-muted">O 0 o I l 1 |</span>
            </span>
            <input
              type="checkbox"
              checked={options.excludeAmbiguous}
              onChange={(e) => update('excludeAmbiguous', e.target.checked)}
              className="peer sr-only"
            />
            <span
              aria-hidden
              className="relative h-7 w-12 shrink-0 rounded-full border-2 border-ink bg-white transition-colors peer-checked:bg-lime peer-focus-visible:outline-3 peer-focus-visible:outline-cobalt after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:border-2 after:border-ink after:bg-white after:transition-transform peer-checked:after:translate-x-5"
            />
          </label>
        </section>

        {/* Historial */}
        {history.length > 0 && (
          <section className="mt-5 rounded-2xl border-2 border-ink bg-white p-5 shadow-hard">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Copiadas recientemente</h2>
              <button type="button" onClick={() => setHistory([])} className="text-sm text-muted underline underline-offset-4 hover:text-ink">
                Borrar
              </button>
            </div>
            <ul className="mt-3 space-y-2">
              {history.map((p) => (
                <li key={p}>
                  <button
                    type="button"
                    onClick={() => copy(p)}
                    title="Copiar de nuevo"
                    className="w-full truncate rounded-lg border-2 border-ink/15 px-3 py-2 text-left font-mono text-sm hover:border-ink hover:bg-paper"
                  >
                    {p}
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted">Solo se guardan en memoria; desaparecen al cerrar la pestaña.</p>
          </section>
        )}

        <footer className="mt-10 text-center font-mono text-xs text-muted">
          Generado con <code>crypto.getRandomValues</code> · nada sale de tu navegador
        </footer>
      </div>
    </main>
  )
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="hidden items-center gap-1 sm:inline-flex">
      <span className={`h-2 w-2 rounded-full ${color}`} />
      {label}
    </span>
  )
}

function Kbd({ children, dark }: { children: string; dark?: boolean }) {
  return (
    <kbd
      className={`hidden rounded border px-1.5 font-mono text-[11px] sm:inline ${
        dark ? 'border-white/40 text-white/70' : 'border-ink/40 text-ink/60'
      }`}
    >
      {children}
    </kbd>
  )
}

function Stat({ label, value, suffix, small }: { label: string; value: string; suffix?: string; small?: boolean }) {
  return (
    <div className="rounded-2xl border-2 border-ink bg-white p-4 shadow-hard">
      <p className="font-mono text-xs uppercase tracking-widest text-muted">{label}</p>
      <p className={`mt-1 font-bold leading-tight ${small ? 'text-lg' : 'text-3xl'}`}>
        {value}
        {suffix && <span className="ml-1 text-sm font-medium text-muted">{suffix}</span>}
      </p>
    </div>
  )
}
