// Moves documents and saved links from the old library into notes (PLAN-E-01 section 8).
//   npm run migrate:notes                      -> reports what would happen, changes nothing
//   npm run migrate:notes -- --apply           -> creates the notes; the old data stays
//   npm run migrate:notes -- --drop-old        -> removes the old library data once every note exists
// Each writing step first saves a JSON backup in Server/backups.
import { connect, disconnect } from '../src/db.js'
import { migrateNotes } from '../src/services/migrate-notes.js'

const args = new Set(process.argv.slice(2))
const unknown = [...args].filter((a) => !['--apply', '--drop-old'].includes(a))
if (unknown.length) {
  console.error(`Unknown option: ${unknown.join(' ')}. Use --apply or --drop-old.`)
  process.exit(1)
}

await connect()
try {
  const r = await migrateNotes({ apply: args.has('--apply'), dropOld: args.has('--drop-old') })
  if (r.nothing) console.log('Nothing to move: there is no old library data.')
  else {
    console.log(`Old library: ${r.documents} documents, ${r.files} saved links and files (${r.uploads} with stored uploads), ${r.oldHistory} history entries.`)
    if (r.created) console.log(`Created ${r.created} notes.`)
    else if (r.removed) console.log('Every note already existed.')
    else console.log(r.notesToCreate ? `Would create ${r.notesToCreate} notes. Run again with --apply to create them.` : 'Every note already exists. Run with --drop-old to remove the old data.')
    if (r.removed) console.log('Removed the old library data. Files in the uploads folder were not touched.')
    for (const file of r.backups) console.log(`Backup: ${file}`)
  }
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
} finally {
  await disconnect()
}
