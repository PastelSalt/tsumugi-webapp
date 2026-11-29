import { Router } from 'express'
import { z } from 'zod'
import { body, noContent, objectId, send, tagList, validate } from '../http.js'
import { rateLimit } from '../middleware.js'
import * as notes from '../services/notes.js'

export const notesRouter = Router()
const id = z.object({ id: objectId })
// Autosave writes often, so saving is limited per account rather than per address.
const saving = rateLimit({ name: 'note-save', windowMs: 60_000, max: 120, key: (req) => String(req.ctx.userId) })

const fields = {
  projectId: objectId.nullable(),
  title: z.string().max(200),
  body: z.string().max(60_000), // the exact limit, with its plain message, is checked by the service
  tags: tagList,
  pinned: z.boolean(),
}
const optional = Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v.optional()]))

notesRouter.get('/notes', validate({ query: z.object({ projectId: z.union([objectId, z.literal('none')]).optional(), q: z.string().max(100).optional() }) }), async (req, res) => {
  send(res, (await notes.listNotes(req.ctx, req.valid.query)).map((n) => notes.shapeNote(req.ctx, n)))
})
notesRouter.get('/notes/usage', async (req, res) => send(res, await notes.usage(req.ctx)))
notesRouter.post('/notes', saving, validate({ body: body(optional) }), async (req, res) => {
  send(res, notes.shapeNote(req.ctx, await notes.createNote(req.ctx, req.valid.body), { withBody: true }), 201)
})
notesRouter.get('/notes/:id', validate({ params: id }), async (req, res) => {
  send(res, notes.shapeNote(req.ctx, await notes.getNote(req.ctx, req.valid.params.id), { withBody: true }))
})
notesRouter.patch('/notes/:id', saving, validate({
  params: id,
  body: body({ ...optional, baseRevision: z.number().int().min(1).optional() })
    .refine((b) => (b.title === undefined && b.body === undefined) || b.baseRevision !== undefined, { message: 'Send baseRevision with a title or text so a save cannot overwrite newer writing.', path: ['baseRevision'] }),
}), async (req, res) => {
  send(res, notes.shapeNote(req.ctx, await notes.updateNote(req.ctx, req.valid.params.id, req.valid.body), { withBody: true }))
})
notesRouter.delete('/notes/:id', validate({ params: id }), async (req, res) => { await notes.deleteNote(req.ctx, req.valid.params.id); noContent(res) })
notesRouter.get('/notes/:id/export', validate({ params: id }), async (req, res) => {
  const note = await notes.getNote(req.ctx, req.valid.params.id)
  res.setHeader('Content-Type', 'text/markdown; charset=utf-8')
  res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(`${note.title}.md`)}`)
  res.send(/^#\s/.test(note.body) ? note.body : `# ${note.title}\n\n${note.body}`)
})
