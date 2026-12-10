import { useMemo, useState } from 'react'
import {
  type CharsetKey,
  type PasswordOptions,
  entropyBits,
  generatePassword,
  strengthFromEntropy,
} from './lib/password'

const CHARSET_OPTIONS: { key: CharsetKey; label: string; sample: string }[] = [
  { key: 'uppercase', label: 'Mayúsculas', sample: 'ABC' },
  { key: 'lowercase', label: 'Minúsculas', sample: 'abc' },
  { key: 'numbers', label: 'Números', sample: '123' },
  { key: 'symbols', label: 'Símbolos', sample: '#$&' },
]

const STRENGTH_COLORS = ['bg-slate-700', 'bg-red-500', 'bg-amber-400', 'bg-lime-400', 'bg-emerald-400']

const DEFAULT_OPTIONS: PasswordOptions = {
  length: 16,
  uppercase: true,
  lowercase: true,
  numbers: true,
  symbols: false,
  excludeAmbiguous: false,
}

const MIN_LENGTH = 4
const MAX_LENGTH = 64

export default function App() {
  const [options, setOptions] = useState<PasswordOptions>(DEFAULT_OPTIONS)
  const [password, setPassword] = useState(() => generatePassword(DEFAULT_OPTIONS))
  const [copied, setCopied] = useState(false)

  const noneSelected = !CHARSET_OPTIONS.some(({ key }) => options[key])
  const bits = useMemo(() => entropyBits(options), [options])
  const strength = strengthFromEntropy(bits)

  const regenerate = (opts: PasswordOptions = options) => {
    setPassword(generatePassword(opts))
    setCopied(false)
  }

  const update = <K extends keyof PasswordOptions>(key: K, value: PasswordOptions[K]) => {
    const next = { ...options, [key]: value }
    setOptions(next)
    regenerate(next)
  }

  const copy = async () => {
    if (!password) return
    try {
      await navigator.clipboard.writeText(password)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setCopied(false)
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">
        <header className="text-center space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">Generador de Contraseñas</h1>
          <p className="text-sm text-slate-400">Elige los tipos de caracteres y la longitud.</p>
        </header>

        {/* Resultado */}
        <section className="rounded-xl bg-slate-900 border border-slate-800 p-4 flex items-center gap-3">
          <output
            aria-live="polite"
            className={`flex-1 font-mono text-lg break-all select-all ${password ? 'text-slate-100' : 'text-slate-500'}`}
          >
            {password || 'Selecciona al menos un tipo'}
          </output>
          <button
            type="button"
            onClick={() => regenerate()}
            disabled={noneSelected}
            title="Generar otra"
            aria-label="Generar otra contraseña"
            className="shrink-0 rounded-lg p-2 text-slate-300 hover:bg-slate-800 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition"
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
              <path d="M21 3v5h-5" />
            </svg>
          </button>
        </section>

        {/* Opciones */}
        <section className="rounded-xl bg-slate-900 border border-slate-800 p-5 space-y-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="length" className="text-sm text-slate-300">Longitud</label>
              <span className="font-mono text-emerald-400 text-lg">{options.length}</span>
            </div>
            <input
              id="length"
              type="range"
              min={MIN_LENGTH}
              max={MAX_LENGTH}
              value={options.length}
              onChange={(e) => update('length', Number(e.target.value))}
              className="w-full accent-emerald-400 cursor-pointer"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            {CHARSET_OPTIONS.map(({ key, label, sample }) => {
              const active = options[key]
              return (
                <button
                  key={key}
                  type="button"
                  role="switch"
                  aria-checked={active}
                  onClick={() => update(key, !active)}
                  className={`rounded-lg border px-3 py-3 text-left transition ${
                    active
                      ? 'border-emerald-400/60 bg-emerald-400/10 text-white'
                      : 'border-slate-700 bg-slate-800/40 text-slate-400 hover:border-slate-500'
                  }`}
                >
                  <span className="block text-sm font-medium">{label}</span>
                  <span className="block font-mono text-xs opacity-70">{sample}</span>
                </button>
              )
            })}
          </div>

          <label className="flex items-center gap-3 text-sm text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={options.excludeAmbiguous}
              onChange={(e) => update('excludeAmbiguous', e.target.checked)}
              className="w-4 h-4 accent-emerald-400"
            />
            Excluir caracteres ambiguos <span className="font-mono text-slate-500">(O 0 o I l 1 |)</span>
          </label>

          {/* Fortaleza */}
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-slate-400">Fortaleza</span>
              <span className="text-slate-200">
                {strength.label}
                {bits > 0 && <span className="text-slate-500"> · {bits} bits</span>}
              </span>
            </div>
            <div className="flex gap-1">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className={`h-1.5 flex-1 rounded-full transition-colors ${
                    i <= strength.level ? STRENGTH_COLORS[strength.level] : 'bg-slate-800'
                  }`}
                />
              ))}
            </div>
          </div>
        </section>

        <button
          type="button"
          onClick={copy}
          disabled={!password}
          className="w-full rounded-xl bg-emerald-400 py-3 font-semibold text-slate-950 hover:bg-emerald-300 active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed transition"
        >
          {copied ? '¡Copiada!' : 'Copiar contraseña'}
        </button>

        <p className="text-center text-xs text-slate-500">
          Se genera en tu navegador con <span className="font-mono">crypto.getRandomValues</span>. Nada se envía a ningún servidor.
        </p>
      </div>
    </main>
  )
}
