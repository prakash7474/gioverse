import { Router } from 'express'
import { z } from 'zod'
import { SRS_SECTION_ORDER } from '../../domain/constants.js'
import { created, ok } from '../../http/respond.js'
import { parse } from '../../http/validate.js'
import { currentUser, requireAuth } from '../../middleware/auth.js'
import {
  approveDocument,
  exportMarkdown,
  exportPdfData,
  generateDocument,
  getDocumentById,
  getLatestDocument,
  listDocumentVersions,
  regenerateSections,
  submitForReview,
  updateSection,
} from './documents.service.js'
import { renderPdf } from './pdf.js'

const sectionSchema = z.object({
  content: z.string().max(60_000),
})

const regenerateSchema = z.object({
  sections: z.array(z.enum(SRS_SECTION_ORDER)).min(1),
})

const pid = (req: { params: Record<string, string> }) => req.params.projectId

export const documentsRouter = Router({ mergeParams: true })
documentsRouter.use(requireAuth)

documentsRouter.get('/', async (req, res) => {
  ok(res, await getLatestDocument(currentUser(req).id, pid(req)))
})

documentsRouter.get('/versions', async (req, res) => {
  ok(res, await listDocumentVersions(currentUser(req).id, pid(req)))
})

documentsRouter.post('/generate', async (req, res) => {
  created(res, await generateDocument(currentUser(req).id, pid(req)))
})

documentsRouter.get('/:documentId', async (req, res) => {
  ok(
    res,
    await getDocumentById(currentUser(req).id, pid(req), req.params.documentId),
  )
})

documentsRouter.patch('/:documentId/sections/:key', async (req, res) => {
  const body = parse(sectionSchema, req.body)
  ok(
    res,
    await updateSection(
      currentUser(req).id,
      pid(req),
      req.params.documentId,
      req.params.key,
      body.content,
    ),
  )
})

documentsRouter.post('/:documentId/regenerate', async (req, res) => {
  const body = parse(regenerateSchema, req.body)
  ok(
    res,
    await regenerateSections(
      currentUser(req).id,
      pid(req),
      req.params.documentId,
      body.sections,
    ),
  )
})

documentsRouter.post('/:documentId/submit', async (req, res) => {
  ok(res, await submitForReview(currentUser(req).id, pid(req), req.params.documentId))
})

documentsRouter.post('/:documentId/approve', async (req, res) => {
  ok(res, await approveDocument(currentUser(req).id, pid(req), req.params.documentId))
})

documentsRouter.get('/:documentId/export/markdown', async (req, res) => {
  const { filename, content } = await exportMarkdown(
    currentUser(req).id,
    pid(req),
    req.params.documentId,
  )
  res.setHeader('Content-Type', 'text/markdown; charset=utf-8')
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
  res.send(content)
})

documentsRouter.get('/:documentId/export/pdf', async (req, res) => {
  const { document, filename, sections } = await exportPdfData(
    currentUser(req).id,
    pid(req),
    req.params.documentId,
  )
  const buffer = await renderPdf(
    document.title,
    `Version ${document.version} · ${document.status} · generated ${new Date(document.generatedAt).toDateString()}`,
    sections,
  )
  res.setHeader('Content-Type', 'application/pdf')
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
  res.setHeader('Content-Length', String(buffer.length))
  res.send(buffer)
})
