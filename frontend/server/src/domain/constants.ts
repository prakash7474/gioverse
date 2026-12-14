export const PROJECT_STATUSES = ['draft', 'active', 'in_review', 'approved', 'archived'] as const
export const REQUIREMENT_STATUSES = ['draft', 'proposed', 'confirmed', 'approved', 'rejected'] as const
export const PRIORITIES = ['low', 'medium', 'high', 'critical'] as const
export const SEVERITIES = ['low', 'medium', 'high', 'critical'] as const
export const RISK_STATUSES = ['open', 'mitigated', 'accepted', 'closed'] as const
export const RISK_CATEGORIES = ['technical', 'business', 'dependency', 'integration'] as const
export const NFR_CATEGORIES = [
  'security',
  'performance',
  'scalability',
  'availability',
  'reliability',
  'maintainability',
  'usability',
  'accessibility',
  'observability',
] as const
export const RULE_CATEGORIES = [
  'validation',
  'authorization',
  'data',
  'workflow',
  'state',
  'exception',
  'integrity',
] as const
export const ENTITY_PERSISTENCE = ['logical', 'persisted', 'external'] as const
export const QUESTION_STATUSES = ['open', 'answered', 'dismissed'] as const
export const SUGGESTION_STATUSES = ['proposed', 'accepted', 'dismissed'] as const
export const DOCUMENT_STATUSES = ['draft', 'in_review', 'approved'] as const

/** Permission catalog used by the role-permission matrix. */
export const PERMISSION_CATALOG = [
  'project.view',
  'project.edit',
  'project.archive',
  'requirements.create',
  'requirements.edit',
  'requirements.approve',
  'requirements.delete',
  'roles.manage',
  'domain.manage',
  'rules.manage',
  'risks.manage',
  'discovery.run',
  'discovery.answer',
  'srs.generate',
  'srs.edit',
  'srs.approve',
  'exports.download',
  'audit.view',
] as const

export const MODULE_CATALOG = [
  'Dashboard',
  'Discovery',
  'Roles & Permissions',
  'Functional Requirements',
  'Non-Functional Requirements',
  'Domain Model',
  'Business Rules',
  'Risk & Dependencies',
  'SRS Documentation',
  'Settings',
] as const

export const SRS_SECTION_ORDER = [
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
] as const

export type SrsSectionKey = (typeof SRS_SECTION_ORDER)[number]

export const SRS_SECTION_TITLES: Record<SrsSectionKey, string> = {
  introduction: '1. Introduction',
  purpose: '2. Purpose',
  scope: '3. Scope',
  overview: '4. Project Overview',
  roles: '5. User Classes and Roles',
  functional: '6. Functional Requirements',
  nonfunctional: '7. Non-Functional Requirements',
  constraints: '8. System Constraints',
  domain: '9. Domain Entity Inventory',
  rules: '10. Business Rules',
  workflows: '11. User Workflows',
  interfaces: '12. External Interfaces',
  dependencies: '13. Dependencies',
  assumptions: '14. Assumptions',
  risks: '15. Risks',
  acceptance: '16. Acceptance Criteria',
}
