import type {
  Assumption,
  BusinessRule,
  DiscoveryQuestion,
  DomainEntity,
  FunctionalRequirement,
  NonFunctionalRequirement,
  Project,
  Risk,
} from '@prisma/client'
import { parseList, parseRecords } from '../../db.js'
import { SRS_SECTION_ORDER, SRS_SECTION_TITLES, type SrsSectionKey } from '../../domain/constants.js'
import type { EntityAttribute, EntityRelationship } from '../domain/domain.service.js'

export interface SrsInput {
  project: Project
  roles: { name: string; responsibilities: string; permissions: string; modules: string; restrictions: string }[]
  functional: FunctionalRequirement[]
  nonFunctional: NonFunctionalRequirement[]
  entities: DomainEntity[]
  rules: BusinessRule[]
  risks: Risk[]
  assumptions: Assumption[]
  openQuestions: DiscoveryQuestion[]
  authorName: string
  version: number
  generatedAt: Date
}

const STATUS_LABEL: Record<string, string> = {
  draft: 'Draft',
  proposed: 'Proposed',
  confirmed: 'Confirmed',
  approved: 'Approved',
  rejected: 'Rejected',
}

function bullets(items: string[]): string {
  return items.length ? items.map((item) => `- ${item}`).join('\n') : '_None recorded yet._'
}

function paragraphs(value: string, fallback: string): string {
  const trimmed = value.trim()
  return trimmed ? trimmed : fallback
}

function table(headers: string[], rows: string[][]): string {
  if (!rows.length) return '_None recorded yet._'
  const head = `| ${headers.join(' | ')} |`
  const divider = `| ${headers.map(() => '---').join(' | ')} |`
  const body = rows
    .map((row) => `| ${row.map((cell) => cell.replace(/\n/g, ' ').replace(/\|/g, '\\|')).join(' | ')} |`)
    .join('\n')
  return `${head}\n${divider}\n${body}`
}

const dateOnly = (date: Date) =>
  date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })

function section(key: SrsSectionKey, input: SrsInput): string {
  const { project } = input
  const confirmed = input.functional.filter((row) =>
    ['confirmed', 'approved'].includes(row.status),
  )
  const proposed = input.functional.filter((row) =>
    ['proposed', 'draft'].includes(row.status),
  )

  switch (key) {
    case 'introduction':
      return [
        `**Document:** Software Requirements Specification — ${project.name}`,
        `**Version:** ${input.version}.0`,
        `**Status:** ${STATUS_LABEL[project.status] ?? project.status}`,
        `**Date:** ${dateOnly(input.generatedAt)}`,
        `**Prepared by:** ${input.authorName}`,
        '',
        'This specification was assembled from the requirement inventory maintained in the Requirement Engineering Platform. Each requirement carries a lifecycle status:',
        '',
        '- **Confirmed** requirements have been reviewed and accepted by a project stakeholder.',
        '- **Proposed** items (including AI-assisted suggestions) have not been accepted and must not be treated as commitments.',
        '- **Draft** items are working notes still under authoring.',
        '- **Rejected** items are retained for traceability only.',
        '',
        'Items explicitly marked _Assumption_ are unverified and carry delivery risk until confirmed.',
      ].join('\n')

    case 'purpose':
      return [
        '### Purpose of this document',
        'This document defines the agreed scope and behaviour of the system so that design, implementation and acceptance testing share a single source of truth.',
        '',
        '### Problem being solved',
        paragraphs(
          project.problemStatement,
          '_No problem statement has been recorded yet. Add one in the project brief so the rationale for the product is unambiguous._',
        ),
        '',
        '### Objectives',
        paragraphs(
          project.objectives,
          '_No objectives have been recorded yet. Objectives should state measurable outcomes rather than features._',
        ),
      ].join('\n')

    case 'scope':
      return [
        '### In scope',
        paragraphs(
          project.description,
          '_No project description has been recorded yet._',
        ),
        '',
        'The following areas are currently covered by confirmed or approved requirements:',
        '',
        bullets(
          [...new Set(confirmed.map((row) => row.module || 'General'))].map(
            (module) => `${module}`,
          ),
        ),
        '',
        '### Explicitly out of scope',
        '_Out-of-scope items must be listed here during discovery. Anything absent from the confirmed requirement inventory below is not committed._',
        '',
        '### Proposed but unconfirmed',
        proposed.length
          ? bullets(
              proposed.map(
                (row) => `${row.code} — ${row.title} (${STATUS_LABEL[row.status] ?? row.status})`,
              ),
            )
          : '_None._',
      ].join('\n')

    case 'overview':
      return [
        table(
          ['Field', 'Value'],
          [
            ['Project name', project.name],
            ['Target audience', project.targetAudience || '_Not recorded_'],
            ['Expected outcomes', project.expectedOutcomes || '_Not recorded_'],
            ['Technology preferences', project.techPreferences || '_Not recorded_'],
            ['Project status', STATUS_LABEL[project.status] ?? project.status],
          ],
        ),
        '',
        '### Expected outcomes',
        paragraphs(project.expectedOutcomes, '_No expected outcomes recorded._'),
      ].join('\n')

    case 'roles': {
      const rows = input.roles.map((role) => [
        role.name,
        role.responsibilities || '—',
        parseList(role.permissions).join(', ') || '—',
        parseList(role.modules).join(', ') || '—',
        role.restrictions || '—',
      ])
      return [
        'User classes are derived from the roles and permissions agreed for this project.',
        '',
        table(['Role', 'Responsibilities', 'Permissions', 'Accessible modules', 'Restrictions'], rows),
      ].join('\n')
    }

    case 'functional': {
      if (!input.functional.length) {
        return '_No functional requirements have been recorded yet._'
      }
      const rows = input.functional.map((row) => [
        row.code,
        row.title,
        row.module || '—',
        row.role || '—',
        row.priority,
        STATUS_LABEL[row.status] ?? row.status,
        parseList(row.acceptanceCriteria).length
          ? parseList(row.acceptanceCriteria).map((item) => `• ${item}`).join(' ')
          : '—',
      ])
      return [
        'Requirement status is authoritative: only **confirmed** and **approved** rows are commitments.',
        '',
        table(
          ['ID', 'Requirement', 'Module', 'Role', 'Priority', 'Status', 'Acceptance criteria'],
          rows,
        ),
        '',
        '### Requirement detail',
        ...input.functional.flatMap((row) => [
          '',
          `#### ${row.code} — ${row.title}`,
          `**Status:** ${STATUS_LABEL[row.status] ?? row.status}${row.source === 'ai' ? ' · _originated from an AI suggestion, human-reviewed_' : ''}`,
          `**Priority:** ${row.priority} · **Module:** ${row.module || '—'} · **Role:** ${row.role || '—'}`,
          '',
          row.description || '_No description provided._',
          '',
          parseList(row.acceptanceCriteria).length
            ? `**Acceptance criteria:**\n${bullets(parseList(row.acceptanceCriteria))}`
            : '**Acceptance criteria:** _Not defined yet._',
          row.dependencies ? `**Dependencies:** ${row.dependencies}` : '',
        ]),
      ]
        .filter((line) => line !== '')
        .join('\n')
    }

    case 'nonfunctional': {
      if (!input.nonFunctional.length) {
        return '_No non-functional requirements have been recorded yet._'
      }
      const rows = input.nonFunctional.map((row) => [
        row.code,
        row.category,
        row.title,
        row.metric || '—',
        row.target || '—',
        row.priority,
        STATUS_LABEL[row.status] ?? row.status,
      ])
      return [
        'Each non-functional requirement must be measurable. Rows without a metric and target are not yet testable.',
        '',
        table(['ID', 'Category', 'Requirement', 'Metric', 'Target', 'Priority', 'Status'], rows),
        '',
        '### Acceptance criteria',
        bullets(
          input.nonFunctional
            .filter((row) => row.acceptanceCriteria.trim())
            .map((row) => `${row.code}: ${row.acceptanceCriteria}`),
        ),
      ].join('\n')
    }

    case 'constraints':
      return [
        '### Project constraints',
        paragraphs(project.constraints, '_No constraints recorded yet._'),
        '',
        '### Technology constraints',
        paragraphs(project.techPreferences, '_No technology preference was recorded; technology choice remains open._'),
        '',
        '### Requirement-level constraints',
        bullets(
          input.functional
            .filter((row) => row.dependencies.trim())
            .map((row) => `${row.code}: depends on ${row.dependencies}`),
        ),
      ].join('\n')

    case 'domain': {
      if (!input.entities.length) return '_No domain entities have been recorded yet._'
      const rows = input.entities.map((entity) => [
        entity.name,
        entity.description || '—',
        parseRecords<EntityAttribute>(entity.attributes)
          .map((attribute) => `${attribute.name}: ${attribute.type}${attribute.required ? ' (required)' : ''}`)
          .join(', ') || '—',
        parseRecords<EntityRelationship>(entity.relationships)
          .map((relation) => `${relation.type} → ${relation.to}`)
          .join(', ') || '—',
        entity.ownership || '—',
        entity.persistence,
      ])
      return [
        'Entities are **logical** domain concepts unless marked `persisted`. Not every entity must become a database table; external systems are marked `external`.',
        '',
        table(
          ['Entity', 'Description', 'Attributes', 'Relationships', 'Ownership', 'Persistence'],
          rows,
        ),
        '',
        '### Lifecycles',
        bullets(
          input.entities
            .filter((entity) => entity.lifecycle.trim())
            .map((entity) => `${entity.name}: ${entity.lifecycle}`),
        ),
      ].join('\n')
    }

    case 'rules':
      return [
        'Business rules are grouped by category. Enforcement describes where the rule is applied.',
        '',
        ...(['validation', 'authorization', 'data', 'workflow', 'state', 'exception', 'integrity'] as const).flatMap(
          (category) => {
            const rows = input.rules.filter((rule) => rule.category === category)
            if (!rows.length) return []
            return [
              '',
              `### ${category[0].toUpperCase()}${category.slice(1)} rules`,
              '',
              table(
                ['ID', 'Rule', 'Description', 'Enforcement', 'Priority', 'Status'],
                rows.map((rule) => [
                  rule.code,
                  rule.title,
                  rule.description || '—',
                  rule.enforcement || '—',
                  rule.priority,
                  STATUS_LABEL[rule.status] ?? rule.status,
                ]),
              ),
            ]
          },
        ),
        ...(input.rules.length ? [] : ['', '_No business rules have been recorded yet._']),
      ].join('\n')

    case 'workflows': {
      const byRole = new Map<string, FunctionalRequirement[]>()
      for (const requirement of confirmed) {
        const roleName = requirement.role || 'Unassigned role'
        byRole.set(roleName, [...(byRole.get(roleName) ?? []), requirement])
      }
      const roleSections = [...byRole.entries()].flatMap(([roleName, requirements]) => [
        '',
        `### ${roleName}`,
        'A user in this role progresses through the following confirmed capabilities:',
        '',
        bullets(parentChain(requirements).map((row) => `${row.code} — ${row.title}`)),
      ])

      return [
        'Workflows below are derived from confirmed requirements grouped by the role that performs them. Sequence reflects requirement order; refine this narrative during review.',
        ...(roleSections.length ? roleSections : ['', '_No confirmed requirements exist yet, so no workflow can be derived._']),
        '',
        '### Entity lifecycle states',
        bullets(
          input.entities
            .filter((entity) => entity.lifecycle.trim())
            .map((entity) => `${entity.name}: ${entity.lifecycle}`),
        ),
      ].join('\n')
    }

    case 'interfaces': {
      const integrationRisks = input.risks.filter(
        (risk) => risk.category === 'integration' || risk.category === 'dependency',
      )
      return [
        '### External interfaces',
        paragraphs(
          project.techPreferences,
          '_No external interfaces or technology preferences have been recorded. Confirm integrations before design begins._',
        ),
        '',
        '### Interface-related dependencies',
        bullets(
          integrationRisks.map(
            (risk) => `${risk.code} — ${risk.title} (${risk.severity} severity)`,
          ),
        ),
        '',
        '### Open interface questions',
        bullets(
          input.openQuestions
            .filter((question) => question.category === 'integrations')
            .map((question) => question.question),
        ),
      ].join('\n')
    }

    case 'dependencies': {
      const dependencyRisks = input.risks.filter(
        (risk) => risk.category === 'dependency' || risk.category === 'integration',
      )
      return [
        '### External dependencies',
        bullets(
          dependencyRisks.map((risk) => `${risk.code} — ${risk.title}. ${risk.description}`),
        ),
        '',
        '### Requirement dependencies',
        bullets(
          input.functional
            .filter((row) => row.dependencies.trim())
            .map((row) => `${row.code} depends on: ${row.dependencies}`),
        ),
      ].join('\n')
    }

    case 'assumptions':
      return [
        'Assumptions are unverified statements that the requirements currently rely on. Each one is a delivery risk until confirmed or invalidated.',
        '',
        table(
          ['Assumption', 'Rationale', 'Status'],
          input.assumptions.map((assumption) => [
            assumption.statement,
            assumption.rationale || '—',
            assumption.status,
          ]),
        ),
        '',
        '### Unresolved questions',
        bullets(input.openQuestions.map((question) => question.question)),
      ].join('\n')

    case 'risks': {
      const rows = input.risks.map((risk) => [
        risk.code,
        risk.category,
        risk.title,
        risk.severity,
        risk.likelihood,
        risk.mitigation || '—',
        risk.status,
      ])
      return [
        'Severity reflects the impact if the risk materialises; likelihood reflects how probable that is.',
        '',
        table(['ID', 'Category', 'Risk', 'Severity', 'Likelihood', 'Mitigation', 'Status'], rows),
        '',
        '### Assumptions requiring resolution',
        bullets(
          input.assumptions
            .filter((assumption) => assumption.status === 'unverified')
            .map((assumption) => assumption.statement),
        ),
      ].join('\n')
    }

    case 'acceptance':
      return [
        'A release is acceptable when every **confirmed** or **approved** requirement below passes its stated criteria, and every non-functional target is measured under the agreed load.',
        '',
        '### Functional acceptance criteria',
        bullets(
          input.functional
            .filter((row) => ['confirmed', 'approved'].includes(row.status))
            .flatMap((row) =>
              parseList(row.acceptanceCriteria).length
                ? parseList(row.acceptanceCriteria).map(
                    (criterion) => `${row.code}: ${criterion}`,
                  )
                : [`${row.code}: _no acceptance criteria defined — requirement is not testable yet._`],
            ),
        ),
        '',
        '### Non-functional acceptance criteria',
        bullets(
          input.nonFunctional.map(
            (row) =>
              `${row.code} (${row.category}): ${row.metric || 'metric'} ${row.target ? `must meet ${row.target}` : 'has no target — not testable yet'}.`,
          ),
        ),
        '',
        '### Exit criteria',
        '- All confirmed requirements are implemented and traceable to a test case.',
        '- No open critical or high severity risk lacks a mitigation owner.',
        '- Unverified assumptions are either confirmed or removed from scope.',
        '- The specification has been reviewed and approved in the platform.',
      ].join('\n')
  }
}

/** Order requirements so dependencies that exist in the set appear first. */
function parentChain(requirements: FunctionalRequirement[]): FunctionalRequirement[] {
  const byCode = new Map(requirements.map((row) => [row.code, row]))
  const ordered: FunctionalRequirement[] = []
  const visiting = new Set<string>()

  const visit = (row: FunctionalRequirement) => {
    if (ordered.includes(row) || visiting.has(row.code)) return
    visiting.add(row.code)
    for (const code of row.dependencies.match(/FR-\d+/g) ?? []) {
      const dependency = byCode.get(code)
      if (dependency) visit(dependency)
    }
    ordered.push(row)
  }
  requirements.forEach(visit)
  return ordered
}

export function generateSections(input: SrsInput): { key: string; title: string; content: string }[] {
  return SRS_SECTION_ORDER.map((key) => ({
    key,
    title: SRS_SECTION_TITLES[key],
    content: section(key, input),
  }))
}

/** Rebuild one section from current data without touching other sections. */
export function regenerateSection(key: SrsSectionKey, input: SrsInput): string {
  return section(key, input)
}

export function renderMarkdown(
  documentTitle: string,
  sections: { title: string; content: string }[],
): string {
  return [
    `# ${documentTitle}`,
    '',
    ...sections.flatMap((entry) => [`## ${entry.title}`, '', entry.content, '']),
    '---',
    '',
    '_Generated by the Requirement Engineering Platform. Proposed and draft items are not commitments until approved._',
    '',
  ].join('\n')
}
