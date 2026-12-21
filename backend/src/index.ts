import { createApp } from './app.js'
import { env } from './config/env.js'
import { createContext } from './context.js'

const app = createApp(await createContext())
app.listen(env.PORT, (error) => {
  if (error) throw error
  console.log(`RAU-PAM API listening on http://localhost:${env.PORT}`)
})
