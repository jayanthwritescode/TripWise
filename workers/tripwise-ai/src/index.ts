import type { Env } from './config'
import { handle } from './request'
export { Quota } from './quota'

export default {
  fetch(request, env, ctx) {
    return handle(request, env, undefined, ctx)
  },
} satisfies ExportedHandler<Env>
