import type { Document, DocumentSection } from '@prisma/client'
import { prisma } from '../../db.js'
import {
  SRS_SECTION_ORDER,
  SRS_SECTION_TITLES,
  type SrsSectionKey,
} from '../../domain/constants.js'
import { badRequest, notFound } from '../../http/errors.js'
import { audit } from '../../services/audit.js'
import { getOwnedProject } from '../../services/projectAccess.js'
import type { SrsInput } from './srs.js'
import { generateSections, regenerateSection, renderMarkdown } from './srs.js'

export function serializeDocument(
  document: Document & { sections: DocumentSection[] },
) {
  return {
    ...document,
    generatedAt: document.generatedAt.toISOString(),
    updatedAt: document.updatedAt.toISOString(),
    approvedAt: document.approvedAt?.toISOString() ?? null,
    sections: document.sections
      .sort((a, b) => a.order - b.order)
      .map((entry) => ({ ...entry, updatedAt: entry.updatedAt.toISOString() })),
  }
}

async function buildInput(
  userId: string,
  projectId: string,
  version: number,
): Promise<SrsInput> {
  const project = await getOwnedProject(userId, projectId)
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } })
  const [roles, functional, nonFunctional, entities, rules, risks, assumptions, openQuestions] =
    await Promise.all([
      prisma.role.findMany({ where: { projectId } }),
      prisma.functionalRequirement.findMany({ where: { projectId }, orderBy: { code: 'asc' } }),
      prisma.nonFunctionalRequirement.findMany({
        where: { projectId },
        orderBy: [{ category: 'asc' }, { code: 'asc' }],
      }),
      prisma.domainEntity.findMany({ where: { projectId }, orderBy: { name: 'asc' } }),
      prisma.businessRule.findMany({ where: { projectId }, orderBy: { code: 'asc' } }),
      prisma.risk.findMany({ where: { projectId }, orderBy: { code: 'asc' } }),
      prisma.assumption.findMany({ where: { projectId }, orderBy: { createdAt: 'asc' } }),
      prisma.discoveryQuestion.findMany({
        where: { projectId, status: 'open' },
        orderBy: { createdAt: 'asc' },
      }),
    ])

  return {
    project,
    roles,
    functional,
    nonFunctional,
    entities,
    rules,
    risks,
    assumptions,
    openQuestions,
    authorName: user.name,
    version,
    generatedAt: new Date(),
  }
}

export async function generateDocument(userId: string, projectId: string) {
  const project = await getOwnedProject(userId, projectId)
  const latest = await prisma.document.findFirst({
    where: { projectId },
    orderBy: { version: 'desc' },
  })
  const version = (latest?.version ?? 0) + 1
  const input = await buildInput(userId, projectId, version)
  const sections = generateSections(input)

  const document = await prisma.document.create({
    data: {
      projectId,
      version,
      title: `Software Requirements Specification — ${project.name}`,
      sections: {
        create: sections.map((entry, order) => ({
          key: entry.key,
          title: entry.title,
          content: entry.content,
          order,
        })),
      },
    },
    include: { sections: true },
  })

  if (project.status === 'draft') {
    await prisma.project.update({ where: { id: projectId }, data: { status: 'active' } })
  }

  await audit({
    userId,
    projectId,
    action: 'srs.generated',
    entityType: 'document',
    entityId: document.id,
    summary: `Generated SRS version ${version}`,
  })

  return serializeDocument(document)
}

export async function getLatestDocument(userId: string, projectId: string) {
  await getOwnedProject(userId, projectId)
  const document = await prisma.document.findFirst({
    where: { projectId },
    orderBy: { version: 'desc' },
    include: { sections: true },
  })
  return document ? serializeDocument(document) : null
}

export async function listDocumentVersions(userId: string, projectId: string) {
  await getOwnedProject(userId, projectId)
  const documents = await prisma.document.findMany({
    where: { projectId },
    orderBy: { version: 'desc' },
    select: {
      id: true,
      version: true,
      status: true,
      generatedAt: true,
      approvedAt: true,
    },
  })
  return documents.map((document) => ({
    ...document,
    generatedAt: document.generatedAt.toISOString(),
    approvedAt: document.approvedAt?.toISOString() ?? null,
  }))
}

async function requireDocument(userId: string, projectId: string, documentId: string) {
  await getOwnedProject(userId, projectId)
  const document = await prisma.document.findFirst({
    where: { id: documentId, projectId },
    include: { sections: true },
  })
  if (!document) throw notFound('Document not found')
  return document
}

export async function updateSection(
  userId: string,
  projectId: string,
  documentId: string,
  key: string,
  content: string,
) {
  const document = await requireDocument(userId, projectId, documentId)
  if (!SRS_SECTION_ORDER.includes(key as SrsSectionKey)) {
    throw badRequest('Unknown specification section')
  }

  await prisma.documentSection.update({
    where: { documentId_key: { documentId, key } },
    data: { content, edited: true },
  })

  // Editing an approved specification reopens it for review.
  if (document.status === 'approved') {
    await prisma.document.update({
      where: { id: documentId },
      data: { status: 'in_review', approvedAt: null, approvedBy: null },
    })
  }

  await audit({
    userId,
    projectId,
    action: 'srs.section_edited',
    entityType: 'document_section',
    entityId: `${documentId}:${key}`,
    summary: `Edited section ${SRS_SECTION_TITLES[key as SrsSectionKey]}`,
  })

  return getDocumentById(userId, projectId, documentId)
}

export async function regenerateSections(
  userId: string,
  projectId: string,
  documentId: string,
  keys: SrsSectionKey[],
) {
  const document = await requireDocument(userId, projectId, documentId)
  if (!keys.length) throw badRequest('Select at least one section to regenerate')

  const input = await buildInput(userId, projectId, document.version)
  for (const key of keys) {
    if (!SRS_SECTION_ORDER.includes(key)) throw badRequest(`Unknown section: ${key}`)
    await prisma.documentSection.update({
      where: { documentId_key: { documentId, key } },
      data: { content: regenerateSection(key, input), edited: false },
    })
  }

  if (document.status === 'approved') {
    await prisma.document.update({
      where: { id: documentId },
      data: { status: 'in_review', approvedAt: null, approvedBy: null },
    })
  }

  await audit({
    userId,
    projectId,
    action: 'srs.sections_regenerated',
    entityType: 'document',
    entityId: documentId,
    summary: `Regenerated ${keys.length} section(s)`,
    metadata: { keys },
  })

  return getDocumentById(userId, projectId, documentId)
}

export async function getDocumentById(
  userId: string,
  projectId: string,
  documentId: string,
) {
  const document = await requireDocument(userId, projectId, documentId)
  return serializeDocument(document)
}

export async function submitForReview(
  userId: string,
  projectId: string,
  documentId: string,
) {
  await requireDocument(userId, projectId, documentId)
  const updated = await prisma.document.update({
    where: { id: documentId },
    data: { status: 'in_review' },
    include: { sections: true },
  })
  await prisma.project.update({ where: { id: projectId }, data: { status: 'in_review' } })
  await audit({
    userId,
    projectId,
    action: 'srs.submitted',
    entityType: 'document',
    entityId: documentId,
    summary: 'Submitted SRS for review',
  })
  return serializeDocument(updated)
}

export async function approveDocument(
  userId: string,
  projectId: string,
  documentId: string,
) {
  const document = await requireDocument(userId, projectId, documentId)
  if (document.status === 'approved') return serializeDocument(document)

  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } })
  const updated = await prisma.document.update({
    where: { id: documentId },
    data: {
      status: 'approved',
      approvedAt: new Date(),
      approvedBy: user.name,
    },
    include: { sections: true },
  })
  await prisma.project.update({ where: { id: projectId }, data: { status: 'approved' } })

  await audit({
    userId,
    projectId,
    action: 'srs.approved',
    entityType: 'document',
    entityId: documentId,
    summary: `Approved SRS version ${document.version}`,
  })
  return serializeDocument(updated)
}

export async function exportMarkdown(
  userId: string,
  projectId: string,
  documentId: string,
): Promise<{ filename: string; content: string }> {
  const document = await getDocumentById(userId, projectId, documentId)
  const sections = document.sections
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((entry) => ({ title: entry.title, content: entry.content }))
  const content = renderMarkdown(document.title, sections)
  await audit({
    userId,
    projectId,
    action: 'srs.exported',
    entityType: 'document',
    entityId: documentId,
    summary: 'Exported SRS as Markdown',
  })
  return { filename: `${slug(document.title)}-v${document.version}.md`, content }
}

export async function exportPdfData(userId: string, projectId: string, documentId: string) {
  const document = await getDocumentById(userId, projectId, documentId)
  await audit({
    userId,
    projectId,
    action: 'srs.exported',
    entityType: 'document',
    entityId: documentId,
    summary: 'Exported SRS as PDF',
  })
  return {
    document,
    filename: `${slug(document.title)}-v${document.version}.pdf`,
    sections: document.sections
      .slice()
      .sort((a, b) => a.order - b.order)
      .map((entry) => ({ title: entry.title, content: entry.content })),
  }
}

function slug(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 70) || 'srs'
  )
}
