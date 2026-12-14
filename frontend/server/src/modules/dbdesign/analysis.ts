import type {
  DbColumn,
  DbIndexDef,
  NormalizationFinding,
  ValidationIssue,
} from './types.js'

/** Minimal structural shapes so the analysis runs on live rows and snapshots alike. */
export interface EntityLike {
  id: string
  name: string
  persistence?: string
  entityType?: string
  status?: string
  attributes?: { name: string; type?: string; required?: boolean; primaryKey?: boolean; foreignKey?: boolean; enumValues?: string[] }[]
}

export interface RelationshipLike {
  id?: string
  sourceEntityId: string
  targetEntityId: string
  name?: string
  cardinality: string
  referentialBehavior?: string
  uncertain?: boolean
  junctionTableName?: string
  status?: string
}

export interface TableLike {
  id?: string
  name: string
  entityId?: string | null
  kind?: string
  columns: DbColumn[]
  indexes?: DbIndexDef[]
  checks?: { name: string; expression: string }[]
}

export function toSnake(value: string): string {
  return value
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1_$2')
    .replace(/[\s-]+/g, '_')
    .replace(/[^a-zA-Z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase()
}

export function singularSnake(value: string): string {
  const snake = toSnake(value)
  if (snake.endsWith('ies') && snake.length > 3) return `${snake.slice(0, -3)}y`
  if (/(s|x|z|ch|sh)es$/.test(snake)) return snake.slice(0, -2)
  if (snake.endsWith('s') && !snake.endsWith('ss')) return snake.slice(0, -1)
  return snake
}

export function tableNameFor(entityName: string): string {
  const singular = singularSnake(entityName)
  if (singular.endsWith('y')) return `${singular.slice(0, -1)}ies`
  if (/(s|x|z|ch|sh)$/.test(singular)) return `${singular}es`
  return `${singular}s`
}

export function junctionNameFor(a: string, b: string): string {
  const pair = [singularSnake(a), singularSnake(b)].sort()
  return `${pair[0]}_${pair[1]}s`
}

const TYPE_FAMILY: Record<string, string> = {
  uuid: 'uuid', identifier: 'uuid',
  integer: 'integer', serial: 'integer', int: 'integer',
  bigint: 'bigint', bigserial: 'bigint',
  decimal: 'numeric', numeric: 'numeric',
  string: 'string', varchar: 'string',
  text: 'text', boolean: 'boolean',
  date: 'date', time: 'time',
  timestamp: 'timestamp', datetime: 'timestamp', timestamptz: 'timestamp',
  json: 'json', jsonb: 'json', enum: 'enum',
}

export function typeFamily(type: string | undefined): string {
  return TYPE_FAMILY[(type ?? '').toLowerCase()] ?? (type ?? 'string').toLowerCase()
}

function pkColumns(table: TableLike): DbColumn[] {
  return table.columns.filter((c) => c.primaryKey)
}

function fkColumns(table: TableLike): DbColumn[] {
  return table.columns.filter((c) => c.references)
}

/** Detect dependency cycles between distinct tables (self-references excluded). */
export function findCycles(tables: TableLike[]): string[][] {
  const graph = new Map<string, string[]>()
  for (const t of tables) {
    graph.set(t.name, (t.columns ?? []).flatMap((c) => (c.references && c.references.table !== t.name ? [c.references.table] : [])))
  }
  const cycles: string[][] = []
  const state = new Map<string, number>()
  const stack: string[] = []
  const visit = (node: string) => {
    state.set(node, 1)
    stack.push(node)
    for (const next of graph.get(node) ?? []) {
      if (!graph.has(next)) continue
      if (state.get(next) === 1) {
        cycles.push([...stack.slice(stack.indexOf(next)), next])
      } else if (!state.get(next)) {
        visit(next)
      }
    }
    stack.pop()
    state.set(node, 2)
  }
  for (const name of graph.keys()) if (!state.get(name)) visit(name)
  return cycles
}

export function validateDesign(
  entities: EntityLike[],
  relationships: RelationshipLike[],
  tables: TableLike[],
): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  const err = (code: string, message: string, extra: Partial<ValidationIssue> = {}) =>
    issues.push({ severity: 'error', code, message, ...extra })
  const warn = (code: string, message: string, extra: Partial<ValidationIssue> = {}) =>
    issues.push({ severity: 'warning', code, message, ...extra })
  const rec = (code: string, message: string, extra: Partial<ValidationIssue> = {}) =>
    issues.push({ severity: 'recommendation', code, message, ...extra })

  const entityById = new Map(entities.map((e) => [e.id, e]))
  const tableByName = new Map(tables.map((t) => [t.name, t]))

  // ── Entity-level checks ──────────────────────────────────────────────────
  for (const entity of entities) {
    const seen = new Set<string>()
    for (const attr of entity.attributes ?? []) {
      const key = attr.name.trim().toLowerCase()
      if (seen.has(key)) {
        err('duplicate_attribute', `Entity "${entity.name}" has a duplicate attribute "${attr.name}".`, { entity: entity.name, attribute: attr.name, suggestion: 'Rename or merge the duplicate attribute.' })
      }
      seen.add(key)
      if ((attr.type ?? '').toLowerCase() === 'enum' && !(attr.enumValues && attr.enumValues.length > 0)) {
        err('invalid_enum', `Attribute "${entity.name}.${attr.name}" is an enum without values.`, { entity: entity.name, attribute: attr.name, suggestion: 'Define the allowed enum values.' })
      }
    }
    if (entity.persistence === 'persisted' && (entity.attributes ?? []).length === 0) {
      warn('entity_without_attributes', `Persisted entity "${entity.name}" has no attributes.`, { entity: entity.name, suggestion: 'Add attributes in the Attribute Designer or mark the entity logical.' })
    }
    const snapTable = tables.find((t) => t.entityId === entity.id)
    if (
      snapTable &&
      ['value_object', 'external'].includes(entity.entityType ?? '') &&
      entity.persistence !== 'persisted'
    ) {
      warn('non_table_entity_has_table', `Entity "${entity.name}" is a ${entity.entityType} but has a physical table.`, { entity: entity.name, suggestion: 'Value objects and external entities usually do not become tables unless persisted deliberately.' })
    }
  }

  // ── Relationship checks ──────────────────────────────────────────────────
  for (const rel of relationships) {
    const source = entityById.get(rel.sourceEntityId)
    const target = entityById.get(rel.targetEntityId)
    if (!source || !target) {
      err('invalid_relationship', 'A relationship references an entity that no longer exists.', { suggestion: 'Delete the relationship or re-point it at an existing entity.' })
      continue
    }
    if (rel.uncertain) {
      warn('uncertain_relationship', `Relationship "${rel.name ?? `${source.name} → ${target.name}`}" is marked uncertain and needs review.`, { entity: source.name, suggestion: 'Confirm cardinality and optionality with the Phase 1 requirements.' })
    }
    if (rel.cardinality === 'many-to-many') {
      const junctionName = rel.junctionTableName || junctionNameFor(source.name, target.name)
      const junction = tables.find((t) => t.kind === 'junction' && t.name === junctionName)
      if (!junction) {
        err('missing_junction_table', `Many-to-many relationship between "${source.name}" and "${target.name}" has no junction table "${junctionName}".`, { entity: source.name, suggestion: 'Generate tables (or create the junction table) before approval.' })
      }
    }
  }

  // ── Table-level checks ───────────────────────────────────────────────────
  const tableNamesSeen = new Set<string>()
  for (const table of tables) {
    if (tableNamesSeen.has(table.name)) {
      err('duplicate_table', `Duplicate table name "${table.name}".`, { table: table.name })
    }
    tableNamesSeen.add(table.name)

    if (!/^[a-z][a-z0-9_]*$/.test(table.name)) {
      warn('naming_inconsistency', `Table "${table.name}" should use lower snake_case.`, { table: table.name, suggestion: 'Rename to snake_case (e.g. order_items).' })
    }
    if (table.columns.length === 0) {
      err('table_without_columns', `Table "${table.name}" has no columns.`, { table: table.name })
      continue
    }

    const pks = pkColumns(table)
    if (pks.length === 0) {
      err('missing_primary_key', `Table "${table.name}" has no primary key.`, { table: table.name, suggestion: 'Designate one column (usually a uuid id) as primary key.' })
    }
    for (const pk of pks) {
      if (pk.nullable) {
        err('invalid_nullability', `Primary key column "${table.name}.${pk.name}" must not be nullable.`, { table: table.name, attribute: pk.name })
      }
    }

    const colSeen = new Set<string>()
    for (const col of table.columns) {
      const key = col.name.toLowerCase()
      if (colSeen.has(key)) {
        err('duplicate_attribute', `Table "${table.name}" has a duplicate column "${col.name}".`, { table: table.name, attribute: col.name })
      }
      colSeen.add(key)
      if (!/^[a-z][a-z0-9_]*$/.test(col.name)) {
        warn('naming_inconsistency', `Column "${table.name}.${col.name}" should use lower snake_case.`, { table: table.name, attribute: col.name })
      }
      if ((col.type ?? '').toLowerCase() === 'enum' && !(col.enumValues?.length) && !col.enumName) {
        err('invalid_enum', `Column "${table.name}.${col.name}" is an enum without values.`, { table: table.name, attribute: col.name, suggestion: 'Provide enum values or a named enum type.' })
      }
      if (col.references) {
        const refTable = tableByName.get(col.references.table)
        if (!refTable) {
          err('invalid_fk_reference', `Column "${table.name}.${col.name}" references missing table "${col.references.table}".`, { table: table.name, attribute: col.name, suggestion: 'Fix the reference or generate the referenced table.' })
        } else {
          const refCol = refTable.columns.find((c) => c.name === col.references!.column)
          if (!refCol) {
            err('invalid_fk_reference', `Column "${table.name}.${col.name}" references missing column "${col.references.table}.${col.references.column}".`, { table: table.name, attribute: col.name })
          } else if (typeFamily(col.type) !== typeFamily(refCol.type) && !(col.type === 'uuid' && refCol.type === 'uuid')) {
            err('incompatible_fk_type', `Foreign key "${table.name}.${col.name}" (${col.type}) is incompatible with referenced "${refCol.name}" (${refCol.type}).`, { table: table.name, attribute: col.name, suggestion: 'Make the FK column type match the referenced primary key type.' })
          }
        }
      }
    }

    if (!table.columns.some((c) => c.unique) && !(table.checks && table.checks.length > 0)) {
      rec('missing_constraints', `Table "${table.name}" has no unique or check constraints.`, { table: table.name, suggestion: 'Add UNIQUE/CHECK constraints that mirror Phase 1 business rules where applicable.' })
    }
  }

  // ── Circular dependencies (warning; SQL defers FK creation) ─────────────
  for (const cycle of findCycles(tables)) {
    warn('circular_dependency', `Circular foreign-key dependency: ${cycle.join(' → ')}.`, { suggestion: 'The SQL generator emits FKs with ALTER TABLE after creation, so this is safe, but review whether one side should be nullable.' })
  }

  // ── Normalization (advisory warnings, never blockers on their own) ──────
  for (const finding of analyzeNormalization(entities, tables)) {
    if (finding.status === 'violation') {
      warn(`normalization_${finding.level.toLowerCase()}`, `${finding.table}: ${finding.issue ?? finding.explanation}`, { table: finding.table, entity: finding.entity, suggestion: finding.suggestion })
    }
  }

  return issues
}

export function analyzeNormalization(entities: EntityLike[], tables: TableLike[]): NormalizationFinding[] {
  const findings: NormalizationFinding[] = []
  const entityName = (t: TableLike) => entities.find((e) => e.id === t.entityId)?.name ?? t.name

  for (const table of tables) {
    const entity = entityName(table)
    const pks = pkColumns(table)
    const nonPks = table.columns.filter((c) => !c.primaryKey)

    // 1NF — repeating groups / non-atomic values
    const repeating = table.columns.filter(
      (c) => ['json', 'jsonb'].includes((c.type ?? '').toLowerCase()) || /_\d+$/.test(c.name) || /(^|_)(list|tags|items)$/.test(c.name),
    )
    if (repeating.length > 0) {
      findings.push({
        entity, table: table.name, level: '1NF', status: 'violation',
        explanation: `Columns ${repeating.map((c) => `"${c.name}"`).join(', ')} contain repeating or non-atomic values.`,
        issue: 'Non-atomic values break first normal form and make querying/sorting unreliable.',
        suggestion: 'Move each repeated value into its own column, or model the collection as a related table with a foreign key.',
        impact: 'Queries can use joins and standard aggregates instead of JSON/text parsing; storage stays comparable.',
      })
    } else {
      findings.push({ entity, table: table.name, level: '1NF', status: 'pass', explanation: 'All columns are atomic; no repeating groups detected.' })
    }

    // 2NF — partial dependency on a composite key
    if (pks.length > 1 && nonPks.length > 0) {
      findings.push({
        entity, table: table.name, level: '2NF', status: 'violation',
        explanation: `Composite primary key (${pks.map((c) => c.name).join(', ')}) with ${nonPks.length} non-key column(s).`,
        issue: 'Non-key attributes may depend on only part of the key (partial dependency).',
        suggestion: 'Verify every non-key column depends on the whole key; move partially-dependent columns to the table of the key part they depend on.',
        impact: 'Removes update anomalies where the same fact is repeated for every combination of the key.',
      })
    } else {
      findings.push({ entity, table: table.name, level: '2NF', status: 'pass', explanation: pks.length > 1 ? 'Composite key with no dependent non-key columns detected.' : 'Single-column key — partial dependency does not apply.' })
    }

    // 3NF — transitive dependencies via a foreign key prefix
    const fks = fkColumns(table)
    const transitive = nonPks.filter((c) =>
      fks.some((fk) => {
        const prefix = fk.name.replace(/_id$/, '')
        return prefix && c.name.startsWith(`${prefix}_`) && !c.references
      }),
    )
    if (transitive.length > 0) {
      findings.push({
        entity, table: table.name, level: '3NF', status: 'violation',
        explanation: `Columns ${transitive.map((c) => `"${c.name}"`).join(', ')} appear to describe the referenced row rather than this row.`,
        issue: 'Attributes that depend on a foreign key (transitive dependency) duplicate data owned by the referenced table.',
        suggestion: 'Remove them here and read them through the relationship; keep only the foreign key.',
        impact: 'Single source of truth for the referenced entity; updates happen in one place.',
      })
    } else {
      findings.push({ entity, table: table.name, level: '3NF', status: 'pass', explanation: 'No transitive dependencies detected.' })
    }

    // BCNF — overlapping candidate keys
    const uniqueNonPk = table.columns.filter((c) => c.unique && !c.primaryKey)
    if (pks.length > 1 && uniqueNonPk.length > 0) {
      findings.push({
        entity, table: table.name, level: 'BCNF', status: 'review',
        explanation: `Composite key plus unique column(s) ${uniqueNonPk.map((c) => `"${c.name}"`).join(', ')}.`,
        issue: 'Overlapping candidate keys can still hide BCNF violations.',
        suggestion: 'Confirm every determinant is a candidate key; split the table if a unique column determines the remaining attributes.',
        impact: 'Small, focused tables when a split is genuinely needed.',
      })
    } else {
      findings.push({ entity, table: table.name, level: 'BCNF', status: 'pass', explanation: 'Every determinant appears to be a candidate key.' })
    }

    // Over-normalization — tiny lookup/reference tables
    if (table.kind === 'reference' && table.columns.length <= 3) {
      findings.push({
        entity, table: table.name, level: 'over-normalization', status: 'review',
        explanation: 'This is a very small reference table.',
        issue: 'A dedicated table is only worth it when values are shared, governed, or extended over time.',
        suggestion: 'Keep the table if codes are governed centrally; otherwise a CHECK/enum constraint may be simpler.',
        impact: 'Fewer joins for stable code lists; governance moves into the model instead.',
      })
    }

    // Denormalization — plausible where JSON snapshot columns sit beside many joins
    const jsonCols = table.columns.filter((c) => ['json', 'jsonb'].includes((c.type ?? '').toLowerCase()))
    if (jsonCols.length > 0 && fks.length >= 2) {
      findings.push({
        entity, table: table.name, level: 'denormalization', status: 'review',
        explanation: `JSON column(s) ${jsonCols.map((c) => `"${c.name}"`).join(', ')} coexist with ${fks.length} foreign keys.`,
        issue: 'Reading through every join can be expensive at volume.',
        suggestion: 'A deliberate denormalized snapshot (e.g. names/prices copied at write time) may be justified for read performance — document it as an explicit trade-off.',
        impact: 'Faster reads; duplicated values must be refreshed on change and can drift.',
      })
    }
  }
  return findings
}

const LOOKUP_COLUMNS = ['status', 'state', 'category', 'type', 'kind', 'tier', 'severity']

export function suggestIndexes(tables: TableLike[]): { table: string; indexes: DbIndexDef[] }[] {
  return tables.map((table) => {
    const suggestions: DbIndexDef[] = []
    const covered = new Set<string>()
    for (const idx of table.indexes ?? []) {
      if (idx.columns?.[0]) covered.add(idx.columns.join(','))
    }
    const pkKey = pkColumns(table).map((c) => c.name).join(',')
    if (pkKey) covered.add(pkKey)

    const push = (def: DbIndexDef) => {
      const key = def.columns.join(',')
      if (covered.has(key)) return
      covered.add(key)
      suggestions.push(def)
    }

    for (const fk of fkColumns(table)) {
      push({
        name: `idx_${table.name}_${fk.name}`,
        columns: [fk.name],
        unique: false,
        suggested: true,
        reason: `Foreign key "${fk.name}" is the join/filter path to "${fk.references!.table}"; unindexed FKs slow joins and parent deletes.`,
      })
    }
    // Second column of a composite PK (classic junction reverse lookup)
    const pks = pkColumns(table)
    if (pks.length > 1) {
      push({
        name: `idx_${table.name}_${pks[1].name}`,
        columns: [pks[1].name],
        unique: false,
        suggested: true,
        reason: `Second primary-key column "${pks[1].name}" is not covered by the composite PK index for lookups in the other direction.`,
      })
    }
    for (const col of table.columns) {
      if (col.primaryKey || col.unique) continue
      if (LOOKUP_COLUMNS.includes(col.name)) {
        push({
          name: `idx_${table.name}_${col.name}`,
          columns: [col.name],
          unique: false,
          suggested: true,
          reason: `"${col.name}" is a status/category column commonly used for filtering lists.`,
        })
      }
    }
    if (table.columns.some((c) => c.name === 'created_at')) {
      push({
        name: `idx_${table.name}_created_at`,
        columns: ['created_at'],
        unique: false,
        suggested: true,
        reason: `"created_at" supports chronological listing and range filters.`,
      })
    }
    if (table.columns.some((c) => c.name === 'deleted_at')) {
      push({
        name: `idx_${table.name}_active`,
        columns: [pkColumns(table)[0]?.name ?? table.columns[0]?.name ?? 'id'].filter(Boolean),
        unique: false,
        partial: '"deleted_at" IS NULL',
        suggested: true,
        reason: 'Partial index keeps only live rows hot for soft-deleted tables.',
      })
    }
    return { table: table.name, indexes: suggestions }
  }).filter((entry) => entry.indexes.length > 0)
}
