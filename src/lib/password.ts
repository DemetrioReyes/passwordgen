export type CharsetKey = 'uppercase' | 'lowercase' | 'numbers' | 'symbols'

export interface PasswordOptions {
  length: number
  uppercase: boolean
  lowercase: boolean
  numbers: boolean
  symbols: boolean
  excludeAmbiguous: boolean
}

export const CHARSETS: Record<CharsetKey, string> = {
  uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lowercase: 'abcdefghijklmnopqrstuvwxyz',
  numbers: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.<>?/~',
}

const AMBIGUOUS = new Set('O0oIl1|')

/** Entero uniforme en [0, max) usando crypto con muestreo por rechazo (sin sesgo de módulo). */
function randomInt(max: number): number {
  const limit = Math.floor(0x100000000 / max) * max
  const buf = new Uint32Array(1)
  let value: number
  do {
    crypto.getRandomValues(buf)
    value = buf[0]
  } while (value >= limit)
  return value % max
}

function getPools(options: PasswordOptions): string[] {
  return (Object.keys(CHARSETS) as CharsetKey[])
    .filter((key) => options[key])
    .map((key) =>
      options.excludeAmbiguous
        ? [...CHARSETS[key]].filter((c) => !AMBIGUOUS.has(c)).join('')
        : CHARSETS[key],
    )
    .filter((pool) => pool.length > 0)
}

/**
 * Genera una contraseña que contiene al menos un carácter de cada tipo seleccionado.
 * Devuelve '' si no hay ningún tipo seleccionado.
 */
export function generatePassword(options: PasswordOptions): string {
  const pools = getPools(options)
  if (pools.length === 0) return ''

  const all = pools.join('')
  const length = Math.max(options.length, pools.length)
  const chars: string[] = pools.map((pool) => pool[randomInt(pool.length)])

  while (chars.length < length) {
    chars.push(all[randomInt(all.length)])
  }

  // Fisher–Yates para que los caracteres garantizados no queden al inicio
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[chars[i], chars[j]] = [chars[j], chars[i]]
  }

  return chars.join('')
}

/** Entropía aproximada en bits. */
export function entropyBits(options: PasswordOptions): number {
  const poolSize = getPools(options).join('').length
  if (poolSize === 0) return 0
  return Math.round(options.length * Math.log2(poolSize))
}

export interface Strength {
  label: string
  level: 0 | 1 | 2 | 3 | 4
}

export function strengthFromEntropy(bits: number): Strength {
  if (bits === 0) return { label: '—', level: 0 }
  if (bits < 40) return { label: 'Débil', level: 1 }
  if (bits < 60) return { label: 'Aceptable', level: 2 }
  if (bits < 80) return { label: 'Fuerte', level: 3 }
  return { label: 'Muy fuerte', level: 4 }
}

export type CharKind = 'letter' | 'number' | 'symbol'

export function charKind(c: string): CharKind {
  if (/[0-9]/.test(c)) return 'number'
  if (/[a-zA-Z]/.test(c)) return 'letter'
  return 'symbol'
}

/** Tiempo estimado para descifrarla por fuerza bruta a 10 mil millones de intentos por segundo. */
export function crackTime(bits: number): string {
  if (bits === 0) return '—'
  const seconds = 2 ** bits / 2 / 1e10
  const units: [number, string, string][] = [
    [60, 'segundo', 'segundos'],
    [60, 'minuto', 'minutos'],
    [24, 'hora', 'horas'],
    [365, 'día', 'días'],
    [100, 'año', 'años'],
    [10, 'siglo', 'siglos'],
  ]
  if (seconds < 1) return 'al instante'
  let value = seconds
  for (const [step, one, many] of units) {
    if (value < step) {
      const n = Math.floor(value)
      return `${n} ${n === 1 ? one : many}`
    }
    value /= step
  }
  // value está ahora en milenios
  if (value < 1e3) return `${Math.floor(value)} milenios`
  if (value < 1e6) return 'millones de años'
  if (value < 1.38e7) return 'miles de millones de años'
  return 'más que la edad del universo'
}
