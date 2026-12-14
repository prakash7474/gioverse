import { pgTypeFor } from './types.js'
import type { TableLike } from './analysis.js'

const quoteIdent = (name: string) => `"${name.replace(/"/g, '""')}"`

function defaultClause(col: TableLike['columns'][number]): string {
  if (!col.defaultValue) return ''
  return ` DEFAULT ${col.defaultValue}`
}

/** Dependency-aware order: referenced tables first; FKs always emitted after CREATEs. */
export function orderTables(tables: TableLike[]): TableLike[] {
  const byName = new Map(tables.map((t) => [t.name, t]))
  const visited = new Set<string>()
  const ordered: TableLike[] = []
  const visit = (table: TableLike) => {
    if (visited.has(table.name)) return
    visited.add(table.name)
    for (const col of table.columns ?? []) {
      const ref = col.references?.table
      if (ref && ref !== table.name && byName.has(ref)) visit(byName.get(ref)!)
    }
    ordered.push(table)
  }
  for (const t of tables) visit(t)
  return ordered
}

export interface MigrationDiff {
  addedTables: string[]
  removedTables: string[]
  addedColumns: { table: string; column: string }[]
  removedColumns: { table: string; column: string }[]
  changedColumns: { table: string; column: string; from: string; to: string }[]
}

/** Semantic diff between two snapshots-level table sets (used for migration preview). */
export function diffTables(before: TableLike[], after: TableLike[]): MigrationDiff {
  const beforeByName = new Map(before.map((t) => [t.name, t]))
  const afterByName = new Map(after.map((t) => [t.name, t]))
  const addedTables = after.filter((t) => !beforeByName.has(t.name)).map((t) => t.name)
  const removedTables = before.filter((t) => !afterByName.has(t.name)).map((t) => t.name)
  const addedColumns: MigrationDiff['addedColumns'] = []
  const removedColumns: MigrationDiff['removedColumns'] = []
  const changedColumns: MigrationDiff['changedColumns'] = []

  for (const table of after) {
    const prev = beforeByName.get(table.name)
    if (!prev) continue
    const prevCols = new Map(prev.columns.map((c) => [c.name, c]))
    for (const col of table.columns) {
      const old = prevCols.get(col.name)
      if (!old) {
        addedColumns.push({ table: table.name, column: col.name })
      } else {
        const from = pgTypeFor(old)
        const to = pgTypeFor(col)
        if (from !== to || old.nullable !== col.nullable) {
          changedColumns.push({ table: table.name, column: col.name, from, to })
        }
      }
    }
    const newNames = new Set(table.columns.map((c) => c.name))
    for (const col of prev.columns) {
      if (!newNames.has(col.name)) removedColumns.push({ table: table.name, column: col.name })
    }
  }
  return { addedTables, removedTables, addedColumns, removedColumns, changedColumns }
}

export function migrationSql(before: TableLike[], after: TableLike[]): string {
  const diff = diffTables(before, after)
  const lines: string[] = [
    '-- Phase 2 migration preview (PostgreSQL)',
    '-- Generated from two saved DbDesignVersion snapshots. REVIEW BEFORE APPLYING:',
    '-- this script is never executed by ReqForge automatically.',
    '',
  ]
  if (diff.removedColumns.length || diff.removedTables.length || diff.changedColumns.length) {
    lines.push('-- ⚠ Contains destructive/altering statements (DROP / ALTER TYPE). Confirm explicitly before applying.', '')
  }
  const afterByName = new Map(after.map((t) => [t.name, t]))
  const beforeByName = new Map(before.map((t) => [t.name, t]))

  for (const name of diff.addedTables) {
    const table = afterByName.get(name)
    if (table) lines.push(createTableSql(table))
  }
  for (const change of diff.addedColumns) {
    const col = afterByName.get(change.table)?.columns.find((c) => c.name === change.column)
    if (!col) continue
    lines.push(`ALTER TABLE ${quoteIdent(change.table)} ADD COLUMN ${quoteIdent(col.name)} ${pgTypeFor(col)}${col.nullable ? '' : ' NOT NULL'}${defaultClause(col)};`)
  }
  for (const change of diff.changedColumns) {
    lines.push(`ALTER TABLE ${quoteIdent(change.table)} ALTER COLUMN ${quoteIdent(change.column)} TYPE ${pgTypeFor(afterByName.get(change.table)!.columns.find((c) => c.name === change.column)!)}; -- was ${change.from}`)
  }
  for (const change of diff.removedColumns) {
    lines.push(`-- DESTRUCTIVE: drops data in ${change.table}.${change.column}`)
    lines.push(`ALTER TABLE ${quoteIdent(change.table)} DROP COLUMN ${quoteIdent(change.column)};`)
  }
  for (const name of diff.removedTables) {
    lines.push(`-- DESTRUCTIVE: drops table ${name}`)
    lines.push(`DROP TABLE IF EXISTS ${quoteIdent(name)} CASCADE;`)
  }
  // FKs + indexes for added tables already covered by createTableSql; emit FKs for added columns with references
  for (const change of diff.addedColumns) {
    const col = afterByName.get(change.table)?.columns.find((c) => c.name === change.column)
    if (col?.references) {
      lines.push(`ALTER TABLE ${quoteIdent(change.table)} ADD CONSTRAINT ${quoteIdent(`fk_${change.table}_${col.name}`)} FOREIGN KEY (${quoteIdent(col.name)}) REFERENCES ${quoteIdent(col.references.table)} (${quoteIdent(col.references.column)});`)
    }
  }
  void beforeByName
  if (lines.length <= 4) lines.push('-- No schema changes detected between the two snapshots.')
  return `${lines.filter(Boolean).join('\n')}\n`
}

export function createTableSql(table: TableLike): string {
  const lines: string[] = []
  const enumCols = table.columns.filter((c) => c.enumName && c.enumValues && c.enumValues.length > 0)
  const seenEnums = new Set<string>()
  for (const col of enumCols) {
    if (seenEnums.has(col.enumName!)) continue
    seenEnums.add(col.enumName!)
    const values = col.enumValues!.map((v) => `'${v.replace(/'/g, "''")}'`).join(', ')
    lines.push(`DO $$ BEGIN`)
    lines.push(`  CREATE TYPE ${quoteIdent(col.enumName!)} AS ENUM (${values});`)
    lines.push(`EXCEPTION WHEN duplicate_object THEN NULL;`)
    lines.push(`END $$;`)
  }

  const colDefs: string[] = []
  for (const col of table.columns) {
    const parts = [quoteIdent(col.name), pgTypeFor(col)]
    if (!col.nullable || col.primaryKey) parts.push('NOT NULL')
    const def = defaultClause(col)
    if (def) parts.push(def.trim())
    if (col.unique && !col.primaryKey) parts.push('UNIQUE')
    colDefs.push(`  ${parts.join(' ')}`)
  }

  const pkCols = table.columns.filter((c) => c.primaryKey)
  if (pkCols.length > 0) {
    colDefs.push(`  CONSTRAINT ${quoteIdent(`pk_${table.name}`)} PRIMARY KEY (${pkCols.map((c) => quoteIdent(c.name)).join(', ')})`)
  }
  for (const check of table.checks ?? []) {
    colDefs.push(`  CONSTRAINT ${quoteIdent(check.name)} CHECK (${check.expression})`)
  }
  for (const col of table.columns) {
    if (col.check) {
      colDefs.push(`  CONSTRAINT ${quoteIdent(`chk_${table.name}_${col.name}`)} CHECK (${col.check})`)
    }
  }

  lines.push(`CREATE TABLE IF NOT EXISTS ${quoteIdent(table.name)} (`)
  lines.push(colDefs.join(',\n'))
  lines.push(`);`)
  return lines.join('\n')
}

export function foreignKeySql(tables: TableLike[]): string[] {
  const out: string[] = []
  for (const table of tables) {
    for (const col of table.columns) {
      if (!col.references) continue
      const constraint = `fk_${table.name}_${col.name}`
      out.push(
        `ALTER TABLE ${quoteIdent(table.name)} ADD CONSTRAINT ${quoteIdent(constraint)} FOREIGN KEY (${quoteIdent(col.name)}) REFERENCES ${quoteIdent(col.references.table)} (${quoteIdent(col.references.column)}) ON DELETE ${onDeleteClause(col)};`,
      )
    }
  }
  return out
}

const BEHAVIOR_ACTION: Record<string, string> = {
  cascade: 'CASCADE',
  restrict: 'RESTRICT',
  set_null: 'SET NULL',
  no_action: 'NO ACTION',
}

export function onDeleteForBehavior(behavior: string | undefined): string {
  return BEHAVIOR_ACTION[behavior ?? ''] ?? 'RESTRICT'
}

function onDeleteClause(col: TableLike['columns'][number]): string {
  const behavior = (col as { onDelete?: string }).onDelete
  return onDeleteForBehavior(behavior)
}

export function indexSql(tables: TableLike[]): string[] {
  const out: string[] = []
  for (const table of tables) {
    for (const idx of table.indexes ?? []) {
      if (!idx.columns?.length) continue
      const unique = idx.unique ? 'UNIQUE ' : ''
      const name = idx.name || `idx_${table.name}_${idx.columns.join('_')}`
      const cols = idx.columns.map(quoteIdent).join(', ')
      const where = idx.partial ? ` WHERE ${idx.partial}` : ''
      out.push(`CREATE ${unique}INDEX IF NOT EXISTS ${quoteIdent(name)} ON ${quoteIdent(table.name)} (${cols})${where};`)
    }
  }
  return out
}

/**
 * Full PostgreSQL DDL for a physical schema: enum types + CREATE TABLE in
 * dependency order, then all foreign keys (safe across cycles), then indexes.
 */
export function generateSql(tables: TableLike[]): string {
  const ordered = orderTables(tables)
  const parts: string[] = [
    '-- ReqForge Phase 2 — PostgreSQL schema',
    '-- Generated from the approved physical model. Review before applying; ReqForge never executes this automatically.',
    'BEGIN;',
    '',
  ]
  for (const table of ordered) {
    parts.push(createTableSql(table), '')
  }
  const fks = foreignKeySql(tables)
  if (fks.length) {
    parts.push('-- Foreign keys (added after all tables exist, so circular references are safe)', ...fks, '')
  }
  const idx = indexSql(tables)
  if (idx.length) {
    parts.push('-- Indexes', ...idx, '')
  }
  parts.push('COMMIT;', '')
  return parts.join('\n')
}

export function schemaDocumentationSections(
  projectName: string,
  tables: TableLike[],
  entities: { name: string; description?: string }[],
  relationships: { name?: string; cardinality: string; sourceName?: string; targetName?: string }[],
): { title: string; content: string }[] {
  const sections: { title: string; content: string }[] = []
  sections.push({
    title: 'Database overview',
    content: `The physical PostgreSQL schema for "${projectName}" contains ${tables.length} table(s) derived from ${entities.length} domain entit${entities.length === 1 ? 'y' : 'ies'}. Generate it from the approved model; it is never applied automatically by ReqForge.`,
  })
  sections.push({
    title: 'Domain model overview',
    content: entities.length
      ? entities.map((e) => `- **${e.name}**${e.description ? ` — ${e.description}` : ''}`).join('\n')
      : '_No domain entities yet._',
  })
  sections.push({
    title: 'Entity descriptions',
    content: entities.length
      ? entities.map((e) => `### ${e.name}\n\n${e.description || '_No description._'}`).join('\n\n')
      : '_No entities._',
  })
  sections.push({ title: 'Entity attributes', content: '(See table definitions below for physical columns and types.)' })
  sections.push({
    title: 'Entity relationships',
    content: relationships.length
      ? relationships.map((r) => `- ${r.sourceName ?? '?'} **${r.cardinality}** ${r.targetName ?? '?'}${r.name ? ` (${r.name})` : ''}`).join('\n')
      : '_No relationships._',
  })
  sections.push({ title: 'ER diagrams', content: 'Export the interactive ER diagram as SVG/PNG from the ER Diagram section; it renders the saved model, not sample data.' })
  sections.push({
    title: 'Table definitions',
    content: tables.length
      ? tables.map((t) => {
          const rows = t.columns.map((c) => `| ${c.name} | ${pgTypeFor(c)} | ${c.nullable && !c.primaryKey ? 'nullable' : 'not null'} | ${c.primaryKey ? 'PK' : ''}${c.unique ? ' UNIQUE' : ''}${c.references ? ` FK → ${c.references.table}.${c.references.column}` : ''} |`).join('\n')
          return `### ${t.name}\n\n| Column | PostgreSQL type | Nullability | Keys |\n|---|---|---|---|\n${rows}`
        }).join('\n\n')
      : '_No tables yet._',
  })
  sections.push({
    title: 'Primary keys',
    content: tables.map((t) => `- ${t.name}: ${t.columns.filter((c) => c.primaryKey).map((c) => c.name).join(', ') || '_none_'}`).join('\n') || '_No tables._',
  })
  sections.push({
    title: 'Foreign keys',
    content: tables.flatMap((t) => t.columns.filter((c) => c.references).map((c) => `- ${t.name}.${c.name} → ${c.references!.table}.${c.references!.column}`)).join('\n') || '_No foreign keys._',
  })
  sections.push({
    title: 'Constraints',
    content: tables.flatMap((t) => [
      ...t.columns.filter((c) => c.check).map((c) => `- CHECK ${t.name}.${c.name}: ${c.check}`),
      ...(t.checks ?? []).map((chk) => `- CHECK ${chk.name}: ${chk.expression}`),
      ...t.columns.filter((c) => c.unique).map((c) => `- UNIQUE ${t.name}.${c.name}`),
    ]).join('\n') || '_No constraints beyond PK/FK._',
  })
  sections.push({
    title: 'Index strategy',
    content: tables.flatMap((t) => (t.indexes ?? []).map((i) => `- ${i.name} on ${t.name} (${i.columns.join(', ')})${i.unique ? ' UNIQUE' : ''}${i.partial ? ` WHERE ${i.partial}` : ''}${i.reason ? ` — ${i.reason}` : ''}`)).join('\n') || '_No indexes defined; review Indexes & Constraints for suggestions._',
  })
  sections.push({ title: 'Normalization analysis', content: 'Open the Normalization section of the Database Architecture workspace for per-table 1NF/2NF/3NF/BCNF findings. Findings are advisory and never auto-applied.' })
  sections.push({
    title: 'Naming conventions',
    content: '- Tables: plural lower snake_case (e.g. `appointments`).\n- Columns: lower snake_case; foreign keys are `<referenced_table_singular>_id`.\n- Primary keys: `id` (uuid) unless a natural composite key is documented.\n- Constraints: `pk_<table>`, `fk_<table>_<column>`, `chk_<table>_<column>`, `idx_<table>_<column>`.',
  })
  sections.push({
    title: 'Data integrity rules',
    content: 'Referential integrity is enforced by foreign keys; domain rules from Phase 1 business rules should be mirrored as CHECK/UNIQUE constraints or application transactions where noted in the validation report.',
  })
  sections.push({
    title: 'Security considerations',
    content: 'Classify sensitive columns in the Attribute Designer. Regulated/PII columns should be encrypted at rest, excluded from logs, and covered by least-privilege grants. ReqForge stores only design metadata, never application row data.',
  })
  sections.push({ title: 'SQL DDL', content: `\`\`\`sql\n${generateSql(tables)}\n\`\`\`` })
  sections.push({
    title: 'Assumptions and limitations',
    content: '- Generated SQL targets PostgreSQL and is a review artifact; ReqForge never executes it against any database.\n- Many-to-many relationships become junction tables with a composite primary key.\n- Circular foreign keys are emitted as ALTER TABLE after all CREATE TABLE statements, so ordering stays safe.\n- Normalization findings are heuristics to support review, not proof of a normal form.',
  })
  return sections
}
