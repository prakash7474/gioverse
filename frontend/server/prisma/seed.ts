/**
 * Development seed data. Creates a demo account with one partially completed
 * project so the dashboard, discovery flow and SRS generator have real data.
 *
 *   npm run db:seed
 */
import bcrypt from 'bcryptjs'
import { prisma } from '../src/db.js'
import { generateDocument } from '../src/modules/documents/documents.service.js'
import {
  approveVersion,
  createRelationship,
  createVersion,
  generateTables,
  updatePhase2Entity,
} from '../src/modules/dbdesign/service.js'

async function main() {
  const email = 'demo@reqforge.dev'
  const existing = await prisma.user.findUnique({ where: { email } })
  if (existing) {
    const project = await prisma.project.findFirst({ where: { ownerId: existing.id } })
    if (project) await seedPhase2(existing.id, project.id)
    console.log('Seed skipped — demo account already exists (Phase 2 design refreshed).')
    return
  }

  const user = await prisma.user.create({
    data: {
      email,
      name: 'Alex Morgan',
      passwordHash: await bcrypt.hash('Demo1234!', 12),
    },
  })

  const project = await prisma.project.create({
    data: {
      ownerId: user.id,
      name: 'MediBook — Clinic Appointment Platform',
      description:
        'A web platform where patients book appointments with clinic practitioners, and clinic staff manage schedules, availability and visit records.',
      problemStatement:
        'Small clinics rely on phone calls and paper diaries. Reception staff double-book rooms, patients miss appointments, and there is no reliable view of practitioner availability across locations.',
      targetAudience:
        'Patients booking non-emergency appointments, reception staff, practitioners managing their schedules, and clinic administrators.',
      objectives:
        'Reduce phone-based booking effort by 60%, cut no-shows by 25% with reminders, and give administrators a single view of utilisation per clinic.',
      expectedOutcomes:
        'Patients self-serve bookings in under three minutes. Reception resolves conflicts from one screen. Administrators export weekly utilisation reports.',
      techPreferences:
        'Responsive web application, PostgreSQL, an external SMS/email provider, and calendar synchronisation with Google Calendar.',
      constraints:
        'Patient data is regulated. Launch is targeted for a single region with 4 clinics and 40 practitioners; budget covers one delivery team.',
      status: 'active',
    },
  })

  await Promise.all([
    prisma.role.create({
      data: {
        projectId: project.id,
        name: 'Patient',
        responsibilities: 'Find practitioners, book, reschedule and cancel their own appointments.',
        permissions: JSON.stringify(['project.view', 'discovery.answer']),
        modules: JSON.stringify(['Dashboard', 'SRS Documentation']),
        restrictions: 'Can only see their own appointments and public practitioner availability.',
      },
    }),
    prisma.role.create({
      data: {
        projectId: project.id,
        name: 'Reception staff',
        responsibilities:
          'Book on behalf of patients, manage cancellations, resolve schedule conflicts.',
        permissions: JSON.stringify([
          'project.view',
          'requirements.create',
          'discovery.answer',
          'exports.download',
        ]),
        modules: JSON.stringify([
          'Dashboard',
          'Functional Requirements',
          'SRS Documentation',
        ]),
        restrictions: 'Cannot change practitioner contracts or clinic-level configuration.',
      },
    }),
    prisma.role.create({
      data: {
        projectId: project.id,
        name: 'Clinic administrator',
        responsibilities:
          'Configure clinics, practitioners and availability rules; review utilisation reporting.',
        permissions: JSON.stringify([
          'project.view',
          'project.edit',
          'requirements.create',
          'requirements.approve',
          'roles.manage',
          'srs.generate',
          'srs.approve',
          'exports.download',
          'audit.view',
        ]),
        modules: JSON.stringify([
          'Dashboard',
          'Roles & Permissions',
          'Functional Requirements',
          'Non-Functional Requirements',
          'SRS Documentation',
        ]),
        restrictions: 'Cannot view clinical notes beyond appointment metadata.',
      },
    }),
  ])

  await prisma.functionalRequirement.createMany({
    data: [
      {
        projectId: project.id,
        code: 'FR-001',
        title: 'Patient registration and sign-in',
        description:
          'A patient creates an account with email and password, verifies their email, and signs in securely.',
        module: 'Accounts',
        role: 'Patient',
        priority: 'critical',
        status: 'confirmed',
        acceptanceCriteria: JSON.stringify([
          'A new patient can register with a valid email and a password of at least 8 characters.',
          'An unverified account cannot book an appointment.',
          'Password reset completes through a single-use link valid for 30 minutes.',
        ]),
      },
      {
        projectId: project.id,
        code: 'FR-002',
        title: 'Search practitioner availability',
        description:
          'Patients search by clinic, speciality and date range and see only slots that are currently bookable.',
        module: 'Booking',
        role: 'Patient',
        priority: 'critical',
        status: 'confirmed',
        acceptanceCriteria: JSON.stringify([
          'Search returns results within 2 seconds for a 30-day range.',
          'Slots already booked or blocked never appear as available.',
        ]),
      },
      {
        projectId: project.id,
        code: 'FR-003',
        title: 'Book an appointment',
        description:
          'A patient reserves an available slot. The slot is held during checkout and confirmed atomically.',
        module: 'Booking',
        role: 'Patient',
        priority: 'critical',
        status: 'confirmed',
        dependencies: 'FR-001, FR-002',
        acceptanceCriteria: JSON.stringify([
          'Two patients cannot hold the same slot.',
          'A confirmed booking appears immediately in the practitioner schedule.',
        ]),
      },
      {
        projectId: project.id,
        code: 'FR-004',
        title: 'Appointment reminders',
        description:
          'The system sends a reminder 24 hours before an appointment through the configured channel.',
        module: 'Notifications',
        role: 'Patient',
        priority: 'high',
        status: 'proposed',
        dependencies: 'FR-003',
        acceptanceCriteria: JSON.stringify([
          'A reminder is dispatched for every confirmed appointment 24 hours ahead.',
          'Delivery failures are retried twice and surfaced to reception.',
        ]),
      },
      {
        projectId: project.id,
        code: 'FR-005',
        title: 'Reschedule and cancel',
        description:
          'Patients reschedule or cancel up to 12 hours before the appointment; reception can act at any time.',
        module: 'Booking',
        role: 'Patient',
        priority: 'high',
        status: 'confirmed',
        dependencies: 'FR-003',
        acceptanceCriteria: JSON.stringify([
          'Cancellation inside the 12-hour window is blocked for patients and allowed for reception.',
          'The freed slot becomes bookable immediately.',
        ]),
      },
      {
        projectId: project.id,
        code: 'FR-006',
        title: 'Practitioner availability management',
        description:
          'Practitioners define weekly availability, block leave, and the system prevents bookings in blocked periods.',
        module: 'Scheduling',
        role: 'Clinic administrator',
        priority: 'high',
        status: 'proposed',
        acceptanceCriteria: JSON.stringify([
          'Blocking a period removes affected slots from search immediately.',
          'Existing appointments in a newly blocked period are flagged for reception.',
        ]),
      },
      {
        projectId: project.id,
        code: 'FR-007',
        title: 'Utilisation reporting',
        description:
          'Administrators export weekly utilisation per clinic and practitioner as CSV and PDF.',
        module: 'Reporting',
        role: 'Clinic administrator',
        priority: 'medium',
        status: 'draft',
        acceptanceCriteria: JSON.stringify([
          'Report totals reconcile with confirmed appointments for the selected week.',
        ]),
      },
    ],
  })

  await prisma.nonFunctionalRequirement.createMany({
    data: [
      {
        projectId: project.id,
        code: 'NFR-001',
        category: 'performance',
        title: 'Availability search latency',
        requirement: 'Availability search must remain responsive at peak booking times.',
        metric: 'p95 response time',
        target: 'under 2 seconds for a 30-day range',
        acceptanceCriteria: 'Measured against 200 concurrent searches at peak load.',
        priority: 'high',
        status: 'confirmed',
      },
      {
        projectId: project.id,
        code: 'NFR-002',
        category: 'security',
        title: 'Account protection',
        requirement:
          'Passwords are hashed with a memory-hard algorithm; sessions expire and can be revoked.',
        metric: 'Hashing + session lifetime',
        target: 'bcrypt cost ≥ 12; idle session expiry 30 minutes',
        acceptanceCriteria: 'Security review confirms no plaintext credentials and enforced expiry.',
        priority: 'critical',
        status: 'confirmed',
      },
      {
        projectId: project.id,
        code: 'NFR-003',
        category: 'availability',
        title: 'Booking service availability',
        requirement: 'Booking must be available during clinic operating hours.',
        metric: 'Monthly uptime',
        target: '99.9% during 07:00–20:00',
        acceptanceCriteria: 'Uptime report reconciles with monitoring for the month.',
        priority: 'high',
        status: 'confirmed',
      },
      {
        projectId: project.id,
        code: 'NFR-004',
        category: 'accessibility',
        title: 'Accessibility baseline',
        requirement: 'Patient-facing journeys meet WCAG 2.2 AA.',
        metric: 'Automated + manual audit',
        target: 'No critical axe-core findings; keyboard-complete booking flow',
        acceptanceCriteria: 'Audit report signed off before launch.',
        priority: 'medium',
        status: 'proposed',
      },
      {
        projectId: project.id,
        code: 'NFR-005',
        category: 'observability',
        title: 'Booking audit trail',
        requirement: 'Every booking state change is recorded with actor, timestamp and reason.',
        metric: 'Audit coverage',
        target: '100% of booking state transitions',
        acceptanceCriteria: 'Audit sample reconciles with booking history.',
        priority: 'high',
        status: 'draft',
      },
    ],
  })

  await prisma.domainEntity.createMany({
    data: [
      {
        projectId: project.id,
        name: 'Appointment',
        description: 'A reserved period between a patient and a practitioner at a clinic.',
        attributes: JSON.stringify([
          { name: 'id', type: 'identifier', required: true },
          { name: 'startsAt', type: 'datetime', required: true },
          { name: 'status', type: 'enum', required: true },
          { name: 'cancellationReason', type: 'text', required: false },
        ]),
        relationships: JSON.stringify([
          { to: 'Patient', type: 'belongs to', description: 'Exactly one patient' },
          { to: 'Practitioner', type: 'belongs to', description: 'Exactly one practitioner' },
          { to: 'Clinic', type: 'occurs at', description: 'Exactly one clinic' },
        ]),
        ownership: 'Clinic administrator owns the record; patient owns the request.',
        lifecycle: 'requested → confirmed → completed | cancelled | no-show',
        persistence: 'persisted',
        status: 'confirmed',
      },
      {
        projectId: project.id,
        name: 'Availability slot',
        description: 'A bookable interval derived from practitioner availability minus blocked time.',
        attributes: JSON.stringify([
          { name: 'startsAt', type: 'datetime', required: true },
          { name: 'endsAt', type: 'datetime', required: true },
          { name: 'bookable', type: 'boolean', required: true },
        ]),
        relationships: JSON.stringify([
          { to: 'Practitioner', type: 'derived from', description: 'Derived, never edited directly' },
        ]),
        ownership: 'System-generated.',
        lifecycle: 'computed on read; never persisted independently',
        persistence: 'logical',
        status: 'confirmed',
      },
      {
        projectId: project.id,
        name: 'Calendar provider',
        description: 'External Google Calendar account synchronised with practitioner schedules.',
        attributes: JSON.stringify([
          { name: 'calendarId', type: 'string', required: true },
          { name: 'syncToken', type: 'string', required: false },
        ]),
        relationships: JSON.stringify([
          { to: 'Practitioner', type: 'syncs with', description: 'One calendar per practitioner' },
        ]),
        ownership: 'Practitioner, mediated by the clinic.',
        lifecycle: 'connected → syncing → revoked',
        persistence: 'external',
        status: 'proposed',
      },
    ],
  })

  await prisma.businessRule.createMany({
    data: [
      {
        projectId: project.id,
        code: 'BR-001',
        category: 'validation',
        title: 'Bookings must be inside availability',
        description:
          'An appointment may only be created for a slot that is bookable at the time of confirmation.',
        enforcement: 'Checked atomically inside the booking transaction.',
        priority: 'critical',
        status: 'confirmed',
      },
      {
        projectId: project.id,
        code: 'BR-002',
        category: 'authorization',
        title: 'Patients act only on their own appointments',
        description: 'A patient may only reschedule or cancel appointments linked to their account.',
        enforcement: 'Enforced in the API authorization layer and verified by tests.',
        priority: 'critical',
        status: 'confirmed',
      },
      {
        projectId: project.id,
        code: 'BR-003',
        category: 'workflow',
        title: 'Late cancellation window',
        description:
          'Patients cannot cancel within 12 hours of the start time; reception staff can.',
        enforcement: 'Policy check in the cancellation service.',
        priority: 'high',
        status: 'proposed',
      },
      {
        projectId: project.id,
        code: 'BR-004',
        category: 'integrity',
        title: 'No double bookings',
        description:
          'A practitioner cannot hold two confirmed appointments at the same time, even across clinics.',
        enforcement: 'Database constraint plus transactional check.',
        priority: 'critical',
        status: 'confirmed',
      },
    ],
  })

  await prisma.risk.createMany({
    data: [
      {
        projectId: project.id,
        code: 'RISK-001',
        category: 'integration',
        title: 'Calendar sync reliability',
        description:
          'Google Calendar API rate limits or outages can leave practitioner schedules stale.',
        severity: 'high',
        likelihood: 'medium',
        mitigation:
          'Queue sync jobs with retry and backoff; show last-synced time to reception; degrade to local availability.',
        owner: 'Platform lead',
        status: 'open',
      },
      {
        projectId: project.id,
        code: 'RISK-002',
        category: 'business',
        title: 'Low patient adoption',
        description:
          'Patients may continue to phone reception, leaving the self-service target unmet.',
        severity: 'medium',
        likelihood: 'medium',
        mitigation: 'Pilot at one clinic, measure booking split weekly, add reception-assisted onboarding.',
        owner: 'Product owner',
        status: 'open',
      },
      {
        projectId: project.id,
        code: 'RISK-003',
        category: 'technical',
        title: 'Double-booking race conditions',
        description:
          'Concurrent booking requests could confirm the same slot without correct locking.',
        severity: 'critical',
        likelihood: 'low',
        mitigation: 'Unique constraint on practitioner + start time and an automated concurrency test.',
        owner: 'Backend engineer',
        status: 'mitigated',
      },
      {
        projectId: project.id,
        code: 'RISK-004',
        category: 'dependency',
        title: 'SMS provider delivery',
        description: 'Reminder delivery depends on a third-party messaging provider.',
        severity: 'medium',
        likelihood: 'medium',
        mitigation: 'Fallback to email, delivery-status webhooks, and a provider abstraction.',
        owner: 'Platform lead',
        status: 'open',
      },
    ],
  })

  await prisma.assumption.createMany({
    data: [
      {
        projectId: project.id,
        statement:
          'Patients have a verified email address or mobile number to receive confirmations.',
        rationale: 'Self-service confirmation depends on reachable contact details.',
        status: 'unverified',
      },
      {
        projectId: project.id,
        statement:
          'Practitioner availability changes are made at least 48 hours in advance, except emergencies.',
        rationale: 'Aggressive schedule changes complicate reminders and patient expectations.',
        status: 'verified',
      },
      {
        projectId: project.id,
        statement:
          'The first release supports one region and English only.',
        rationale: 'Stated in project constraints; confirm before planning localisation.',
        status: 'unverified',
      },
    ],
  })

  const session = await prisma.discoverySession.create({
    data: {
      projectId: project.id,
      provider: 'heuristic',
      summary:
        'Analysed “MediBook — Clinic Appointment Platform” against the discovery checklist. 2 clarification questions remain open. 2 unconfirmed suggestions were identified.',
      questions: {
        create: [
          {
            projectId: project.id,
            category: 'compliance',
            question:
              'Which regulated obligations apply to patient data, and in which jurisdiction is it stored?',
            rationale: 'Compliance duties become hard requirements for storage and audit design.',
            status: 'answered',
            answer:
              'Regional health-records legislation applies. Data stays in the launch region; retention is 7 years for visit metadata.',
            answeredAt: new Date(),
          },
          {
            projectId: project.id,
            category: 'failures',
            question:
              'When the calendar provider is unavailable, should booking fail, queue, or degrade gracefully?',
            rationale: 'Failure behaviour is a requirement, not an implementation detail.',
          },
          {
            projectId: project.id,
            category: 'performance',
            question:
              'What usage should the first release support — expected concurrent users, data volumes, and peak traffic?',
            rationale: 'Measurable load targets are required for performance acceptance criteria.',
          },
        ],
      },
      suggestions: {
        create: [
          {
            projectId: project.id,
            kind: 'feature',
            title: 'Notification preferences',
            description:
              'Per-patient notification settings with channel choices and opt-out handling.',
            rationale:
              'Reminders are referenced in the brief; explicit preferences reduce support load and privacy risk.',
          },
          {
            projectId: project.id,
            kind: 'risk',
            title: 'External integration availability',
            description: 'Third-party API downtime or rate limits can block core flows.',
            rationale: 'Calendar and messaging integrations are outside the team’s direct control.',
          },
        ],
      },
    },
  })

  await generateDocument(user.id, project.id)
  await seedPhase2(user.id, project.id)

  console.log('✓ Seed complete')
  console.log(`  Demo account: ${email} / Demo1234!`)
  console.log(`  Project: ${project.name} (${project.id})`)
  console.log(`  Discovery session: ${session.id}`)
}

/**
 * Phase 2 backfill: turns the demo project's Phase 1 inventory into a
 * complete, approved database architecture. Idempotent — it resets only the
 * Phase 2 artifacts (tables, relationships, versions) for that project.
 */
async function seedPhase2(userId: string, projectId: string) {
  await prisma.dbDesignVersion.deleteMany({ where: { projectId } })
  await prisma.dbTable.deleteMany({ where: { projectId } })
  await prisma.dbRelationship.deleteMany({ where: { projectId } })

  const upsert = async (name: string, patch: Record<string, unknown>) => {
    const existing = await prisma.domainEntity.findFirst({ where: { projectId, name } })
    if (existing) return updatePhase2Entity(userId, projectId, existing.id, patch)
    const created = await prisma.domainEntity.create({
      data: {
        projectId,
        name,
        description: String(patch.description ?? ''),
        businessPurpose: String(patch.businessPurpose ?? ''),
        entityType: String(patch.entityType ?? 'core'),
        attributes: JSON.stringify(patch.attributes ?? []),
        relationships: '[]',
        ownership: String(patch.ownership ?? ''),
        lifecycle: String(patch.lifecycle ?? ''),
        persistence: String(patch.persistence ?? 'persisted'),
        sourceRequirementIds: JSON.stringify(patch.sourceRequirementIds ?? []),
        status: String(patch.status ?? 'confirmed'),
      },
    })
    return created
  }

  const patient = await upsert('Patient', {
    description: 'A person receiving care at a clinic, identified by a verified contact address.',
    businessPurpose: 'Owns appointments, contact details and notification preferences.',
    entityType: 'core',
    persistence: 'persisted',
    status: 'confirmed',
    sourceRequirementIds: ['FR-001', 'FR-003', 'FR-005'],
    ownership: 'Patient owns their profile; clinic administrator governs it.',
    lifecycle: 'registered → verified → active → archived',
    attributes: [
      { name: 'id', type: 'uuid', required: true, primaryKey: true, nullable: false, description: 'Surrogate key' },
      { name: 'fullName', type: 'string', required: true, length: 160, sensitivity: 'pii' },
      { name: 'email', type: 'string', required: true, length: 255, unique: true, sensitivity: 'pii' },
      { name: 'phone', type: 'string', required: false, length: 24, sensitivity: 'pii' },
      { name: 'emailVerifiedAt', type: 'timestamp', required: false },
    ],
  })

  const practitioner = await upsert('Practitioner', {
    description: 'A clinician who publishes availability and sees patients.',
    businessPurpose: 'Owns the schedule that appointments are booked against.',
    entityType: 'core',
    persistence: 'persisted',
    status: 'confirmed',
    sourceRequirementIds: ['FR-002', 'FR-006'],
    attributes: [
      { name: 'id', type: 'uuid', required: true, primaryKey: true, nullable: false },
      { name: 'displayName', type: 'string', required: true, length: 160 },
      { name: 'speciality', type: 'string', required: true, length: 80 },
      { name: 'isAcceptingPatients', type: 'boolean', required: true, defaultValue: 'true' },
    ],
  })

  const clinic = await upsert('Clinic', {
    description: 'A physical location where practitioners see patients.',
    businessPurpose: 'Scopes schedules, rooms and utilisation reporting.',
    entityType: 'supporting',
    persistence: 'persisted',
    status: 'confirmed',
    sourceRequirementIds: ['FR-002', 'FR-007'],
    attributes: [
      { name: 'id', type: 'uuid', required: true, primaryKey: true, nullable: false },
      { name: 'name', type: 'string', required: true, length: 120, unique: true },
      { name: 'region', type: 'string', required: true, length: 80 },
      { name: 'opensAt', type: 'time', required: true, defaultValue: "'07:00'" },
      { name: 'closesAt', type: 'time', required: true, defaultValue: "'20:00'" },
    ],
  })

  const appointment = await prisma.domainEntity.findFirstOrThrow({
    where: { projectId, name: 'Appointment' },
  })
  await updatePhase2Entity(userId, projectId, appointment.id, {
    description: 'A reserved period between a patient and a practitioner at a clinic.',
    businessPurpose: 'The central transactional record: who is seeing whom, where and when.',
    entityType: 'core',
    persistence: 'persisted',
    status: 'confirmed',
    sourceRequirementIds: ['FR-003', 'FR-004', 'FR-005', 'BR-004'],
    ownership: 'Clinic administrator owns the record; patient owns the request.',
    lifecycle: 'requested → confirmed → completed | cancelled | no-show',
    attributes: [
      { name: 'id', type: 'uuid', required: true, primaryKey: true, nullable: false },
      { name: 'patientId', type: 'uuid', required: true, foreignKey: true, references: { entity: 'Patient', attribute: 'id' } },
      { name: 'practitionerId', type: 'uuid', required: true, foreignKey: true, references: { entity: 'Practitioner', attribute: 'id' } },
      { name: 'startsAt', type: 'timestamp', required: true },
      { name: 'endsAt', type: 'timestamp', required: true },
      {
        name: 'status',
        type: 'enum',
        required: true,
        enumValues: ['requested', 'confirmed', 'completed', 'cancelled', 'no_show'],
        sensitivity: 'internal',
      },
      { name: 'cancellationReason', type: 'text', required: false, sensitivity: 'confidential' },
    ],
  })

  // Domain relationships with real cardinality + referential behaviour.
  const rel = (input: Parameters<typeof createRelationship>[2]) =>
    createRelationship(userId, projectId, input)

  await rel({
    sourceEntityId: appointment.id,
    targetEntityId: patient.id,
    name: 'Appointment belongs to Patient',
    cardinality: 'many-to-one',
    referentialBehavior: 'restrict',
    businessMeaning: 'Every appointment has exactly one patient; a patient has many appointments.',
    status: 'confirmed',
  })
  await rel({
    sourceEntityId: appointment.id,
    targetEntityId: practitioner.id,
    name: 'Appointment belongs to Practitioner',
    cardinality: 'many-to-one',
    referentialBehavior: 'restrict',
    businessMeaning: 'A practitioner holds many appointments over time.',
    status: 'confirmed',
  })
  await rel({
    sourceEntityId: practitioner.id,
    targetEntityId: clinic.id,
    name: 'Practitioner works at Clinic',
    cardinality: 'many-to-one',
    referentialBehavior: 'restrict',
    businessMeaning: 'A practitioner is attached to a primary clinic for scheduling.',
    status: 'confirmed',
  })
  await rel({
    sourceEntityId: patient.id,
    targetEntityId: clinic.id,
    name: 'Patient registered at Clinic',
    cardinality: 'many-to-many',
    referentialBehavior: 'cascade',
    businessMeaning: 'A patient may be registered at several clinics; a clinic serves many patients.',
    uncertain: false,
    status: 'confirmed',
  })

  await generateTables(userId, projectId)

  const version = await createVersion(userId, projectId, {
    title: 'Initial physical design',
    changeDescription:
      'Derived from the approved Phase 1 requirements: patients, practitioners, clinics and appointments, with a registration junction.',
  })
  await approveVersion(userId, projectId, version.id)
  console.log('✓ Phase 2 demo design approved')
}

main()
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
