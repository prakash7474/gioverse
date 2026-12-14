import { describe, expect, it } from 'vitest'
import { heuristicProvider } from '../src/ai/heuristic.js'
import type { AnalysisContext } from '../src/ai/types.js'
import { generateSections, renderMarkdown } from '../src/modules/documents/srs.js'
import type { SrsInput } from '../src/modules/documents/srs.js'

const project = {
  id: 'p1',
  ownerId: 'u1',
  name: 'Library Lending',
  description: 'Members borrow books and librarians manage the catalogue.',
  problemStatement: 'Paper lending records are lossy.',
  targetAudience: 'Members and librarians',
  objectives: 'Track every loan reliably.',
  expectedOutcomes: 'No lost loans.',
  techPreferences: '',
  constraints: 'One librarian, small budget.',
  status: 'active',
  createdAt: new Date(),
  updatedAt: new Date(),
  archivedAt: null,
}

const input = {
  project,
  roles: [
    {
      name: 'Librarian',
      responsibilities: 'Manage catalogue',
      permissions: '["project.edit"]',
      modules: '["Dashboard"]',
      restrictions: 'None',
    },
  ],
  functional: [
    {
      id: 'fr1',
      projectId: 'p1',
      code: 'FR-001',
      title: 'Borrow a book',
      description: 'A member borrows a book.',
      module: 'Loans',
      role: 'Member',
      priority: 'high',
      acceptanceCriteria: '["Loan is recorded"]',
      dependencies: '',
      status: 'confirmed',
      source: 'manual',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      id: 'fr2',
      projectId: 'p1',
      code: 'FR-002',
      title: 'Return a book',
      description: 'A member returns a book.',
      module: 'Loans',
      role: 'Member',
      priority: 'high',
      acceptanceCriteria: '[]',
      dependencies: 'FR-001',
      status: 'proposed',
      source: 'ai',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ],
  nonFunctional: [
    {
      id: 'n1',
      projectId: 'p1',
      code: 'NFR-001',
      category: 'performance',
      title: 'Catalogue search',
      requirement: 'Search is quick.',
      metric: 'p95',
      target: '< 1s',
      acceptanceCriteria: '',
      priority: 'medium',
      status: 'confirmed',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ],
  entities: [
    {
      id: 'e1',
      projectId: 'p1',
      name: 'Loan',
      description: 'A borrowing record',
      attributes: '[{"name":"dueAt","type":"date","required":true}]',
      relationships: '[{"to":"Book","type":"references","description":"One book"}]',
      ownership: 'Librarian',
      lifecycle: 'open → returned',
      persistence: 'persisted',
      status: 'confirmed',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ],
  rules: [
    {
      id: 'r1',
      projectId: 'p1',
      code: 'BR-001',
      category: 'validation',
      title: 'Loan limit',
      description: 'Members may hold three books.',
      enforcement: 'API validation',
      priority: 'high',
      status: 'confirmed',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ],
  risks: [
    {
      id: 'k1',
      projectId: 'p1',
      code: 'RISK-001',
      category: 'dependency',
      title: 'Hosting provider outage',
      description: 'The catalogue is unavailable.',
      severity: 'high',
      likelihood: 'low',
      mitigation: 'Status monitoring',
      owner: 'Ops',
      status: 'open',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ],
  assumptions: [
    {
      id: 'a1',
      projectId: 'p1',
      statement: 'Members have email addresses.',
      rationale: 'Notifications depend on it.',
      status: 'unverified',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ],
  openQuestions: [],
  authorName: 'Analyst',
  version: 1,
  generatedAt: new Date('2026-03-01'),
} as unknown as SrsInput

describe('SRS generation', () => {
  it('produces all sixteen ordered sections', () => {
    const sections = generateSections(input)
    expect(sections.map((section) => section.key)).toEqual([
      'introduction',
      'purpose',
      'scope',
      'overview',
      'roles',
      'functional',
      'nonfunctional',
      'constraints',
      'domain',
      'rules',
      'workflows',
      'interfaces',
      'dependencies',
      'assumptions',
      'risks',
      'acceptance',
    ])
  })

  it('distinguishes confirmed and proposed requirements', () => {
    const sections = generateSections(input)
    const functional = sections.find((section) => section.key === 'functional')!
    expect(functional.content).toContain('FR-001')
    expect(functional.content).toContain('Proposed')

    const scope = sections.find((section) => section.key === 'scope')!
    expect(scope.content).toContain('FR-002')
    expect(scope.content).toContain('Proposed but unconfirmed')
  })

  it('lists only confirmed requirements as acceptance criteria', () => {
    const acceptance = generateSections(input).find((section) => section.key === 'acceptance')!
    expect(acceptance.content).toContain('FR-001')
    expect(acceptance.content).not.toContain('FR-002')
    expect(acceptance.content).toContain('NFR-001')
  })

  it('renders a Markdown document with a fidelity disclaimer', () => {
    const markdown = renderMarkdown('SRS — Library Lending', generateSections(input))
    expect(markdown.startsWith('# SRS — Library Lending')).toBe(true)
    expect(markdown).toContain('## 15. Risks')
    expect(markdown).toContain('not commitments until approved')
  })
})

describe('discovery analyst', () => {
  const context: AnalysisContext = {
    project: {
      name: 'Clinic Booking',
      description: 'Patients book appointments online; reminders are sent by email.',
      problemStatement: 'Phone booking is slow.',
      targetAudience: '',
      objectives: '',
      expectedOutcomes: '',
      techPreferences: '',
      constraints: '',
    },
    answered: [],
    existingRequirements: ['Account management'],
    existingRoles: [],
  }

  it('asks gap questions and never treats suggestions as confirmed', async () => {
    const analysis = await heuristicProvider.analyze(context)
    expect(analysis.questions.length).toBeGreaterThan(0)
    expect(analysis.assumptions.length).toBeGreaterThan(0)
    expect(analysis.suggestions.every((entry) => entry.kind === 'feature' || entry.kind === 'risk')).toBe(true)
  })

  it('does not repeat questions that were already answered', async () => {
    const first = await heuristicProvider.analyze(context)
    const target = first.questions[0]
    const second = await heuristicProvider.analyze({
      ...context,
      answered: [{ question: target.question, answer: 'Documented in the project brief.' }],
    })
    expect(second.questions.some((entry) => entry.question === target.question)).toBe(false)
  })

  it('does not suggest features already recorded as requirements', async () => {
    const analysis = await heuristicProvider.analyze(context)
    expect(
      analysis.suggestions.some((entry) => entry.title === 'Account management'),
    ).toBe(false)
  })
})
