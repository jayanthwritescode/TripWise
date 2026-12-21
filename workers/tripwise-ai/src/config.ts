import type { Quota } from './quota'

export interface Env {
  AI?: Ai
  ITINERARY_LIMIT: RateLimit
  QUOTA: DurableObjectNamespace<Quota>
  TURNSTILE_SECRET?: string
  ALLOWED_ORIGINS: string
  MODE: string
  ENABLED: string
  MODEL: string
  OUTPUT_MODE: string
  IP_DAILY: string
  SESSION_DAILY: string
  GLOBAL_DAILY: string
  MAX_DAYS: string
  MAX_PROMPT_CHARS: string
  MAX_OUTPUT_TOKENS: string
  MAX_GENERATIONS: string
  MAX_REPAIRS: string
}

function limit(input: string, maximum: number) {
  const n = Number(input)
  if (!Number.isSafeInteger(n) || n < 0 || n > maximum) throw new Error('Invalid Worker limit')
  return n
}

export function config(env: Env) {
  if (env.MODE !== 'fixture' && env.MODE !== 'ai') throw new Error('Invalid mode')
  if (env.OUTPUT_MODE !== 'schema' && env.OUTPUT_MODE !== 'prompt') throw new Error('Invalid output mode')
  if (env.MODE === 'ai' && (!env.AI || !/^@cf\/[\w.-]+\/[\w.-]+$/.test(env.MODEL)))
    throw new Error('Missing model')
  return {
    enabled: env.ENABLED === 'true' && limit(env.MAX_GENERATIONS, 1) === 1,
    repairs: limit(env.MAX_REPAIRS, 1) === 1,
    maxDays: limit(env.MAX_DAYS, 10),
    maxPrompt: limit(env.MAX_PROMPT_CHARS, 8000),
    maxTokens: limit(env.MAX_OUTPUT_TOKENS, 8192),
    ip: limit(env.IP_DAILY, 500),
    session: limit(env.SESSION_DAILY, 500),
    global: limit(env.GLOBAL_DAILY, 1000),
  }
}

export type Limits = ReturnType<typeof config>
