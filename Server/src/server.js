import { createApp } from './app.js'
import { config } from './config.js'
import { connect, disconnect } from './db.js'
import { purgeOld } from './services/trash.js'

const uri = await connect()
console.log(`Database ready (${config.mongoUri ? uri.replace(/\/\/[^@]*@/, '//***@') : `local, stored in ${config.dataDir}`})`)
const purge = () => purgeOld().then((c) => { if (Object.values(c).some(Boolean)) console.log('Removed old deleted records and activity', c) }).catch((e) => console.warn('Purge skipped:', e.message))
await purge()
setInterval(purge, 24 * 3_600_000).unref()
if (!config.signupsOpen) console.log('New accounts are closed (SIGNUPS_OPEN=false)')

const server = createApp().listen(config.port, config.host, () => console.log(`Tsumugi API listening on http://${config.host === '0.0.0.0' ? 'this-computer' : config.host}:${config.port}/api/v1`))

const stop = async () => { server.close(); await disconnect(); process.exit(0) }
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
