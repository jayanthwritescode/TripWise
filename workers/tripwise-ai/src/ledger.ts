import type { Limits } from './config'

export interface Claim {
  ip: string
  session: string
  fingerprint: string
  repair: boolean
}
export interface Ticket {
  key: string
  id: string
}
export type Outcome = 'ok' | 'malformed' | 'provider_error'
interface Operation {
  id: string
  session: string
  repair: boolean
  status: Outcome | 'pending'
  expires: number
  usage?: { input: number; output: number }
}
export type Reservation =
  | { kind: 'ok'; ticket: Ticket; first: boolean }
  | { kind: 'daily' }
  | { kind: 'duplicate' }
  | { kind: 'invalid_repair' }

const day = (now: number) => new Date(now).toISOString().slice(0, 10)
type Store = Pick<SyncKvStorage, 'get' | 'put'>

// Called inside a SQLite-backed Durable Object transaction. No inference or network
// request runs in the critical section. Pending and unsuccessful calls count too.
export function reserve(store: Store, claim: Claim, limits: Limits, now: number): Reservation {
  const prefix = day(now)
  const globalKey = prefix + ':total'
  const ipKey = prefix + ':ip:' + claim.ip
  const sessionKey = prefix + ':session:' + claim.session
  const key = prefix + ':operation:' + claim.ip + ':' + claim.fingerprint
  const prior = store.get<Operation>(key)
  if (claim.repair) {
    if (
      !limits.repairs ||
      !prior ||
      prior.status !== 'malformed' ||
      prior.repair ||
      prior.session !== claim.session ||
      prior.expires <= now
    )
      return { kind: 'invalid_repair' }
  } else if (prior && prior.expires > now) return { kind: 'duplicate' }
  const count = (key: string) => store.get<number>(key) ?? 0
  const global = count(globalKey)
  const ip = count(ipKey)
  const session = count(sessionKey)
  if (global >= limits.global || ip >= limits.ip || session >= limits.session) return { kind: 'daily' }
  const id = crypto.randomUUID()
  store.put(globalKey, global + 1)
  store.put(ipKey, ip + 1)
  store.put(sessionKey, session + 1)
  store.put<Operation>(key, {
    id,
    repair: claim.repair,
    session: claim.session,
    status: 'pending',
    expires: now + 300000,
  })
  return { kind: 'ok', ticket: { key, id }, first: global === 0 }
}

export function finish(
  store: Store,
  ticket: Ticket,
  status: Outcome,
  usage: Operation['usage'],
  now: number,
) {
  const op = store.get<Operation>(ticket.key)
  if (op?.id !== ticket.id || op.status !== 'pending') return
  const ttl = status === 'malformed' && !op.repair ? 300000 : status === 'provider_error' ? 10000 : 90000
  store.put<Operation>(ticket.key, { ...op, status, expires: now + ttl, usage })
}

export function discardOldEntries(store: SyncKvStorage, now: number) {
  for (const [key] of Array.from(store.list({ end: day(now) }))) store.delete(key)
}
