import { createApp } from './app.js'
import { env } from './config/env.js'
import { createContext } from './context.js'
import { startScheduler } from './services/scheduler.js'

const context = await createContext()
const stopScheduler = startScheduler(context.content)
const server = createApp(context).listen(env.PORT, (error) => {
  if (error) throw error
  console.log(`RAU-PAM API listening on http://localhost:${env.PORT}`)
})

/** Hosts stop a server with SIGTERM. Requests already under way get up to ten seconds to finish. */
function shutDown() {
  stopScheduler()
  server.close(() => process.exit(0))
  setTimeout(() => process.exit(0), 10_000).unref()
}
process.once('SIGTERM', shutDown)
process.once('SIGINT', shutDown)
