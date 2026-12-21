import { DurableObject } from 'cloudflare:workers'
import { config, type Env } from './config'
import { discardOldEntries, finish, reserve, type Claim, type Outcome, type Ticket } from './ledger'

// A single named instance gives consistent counters across Cloudflare locations.
export class Quota extends DurableObject<Env> {
  async reserve(claim: Claim) {
    const now = Date.now()
    const storage = this.ctx.storage
    const result = storage.transactionSync(() => reserve(storage.kv, claim, config(this.env), now))
    if (result.kind === 'ok' && result.first) {
      discardOldEntries(storage.kv, now)
      await storage.setAlarm((Math.floor(now / 86400000) + 1) * 86400000)
    }
    return result
  }
  finish(ticket: Ticket, status: Outcome, usage: { input: number; output: number }) {
    const storage = this.ctx.storage
    storage.transactionSync(() => finish(storage.kv, ticket, status, usage, Date.now()))
  }
  alarm() {
    discardOldEntries(this.ctx.storage.kv, Date.now())
  }
}
