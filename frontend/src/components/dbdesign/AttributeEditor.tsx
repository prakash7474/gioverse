import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/common/Button'
import { Input, Select } from '@/components/common/Form'
import type { DbEntityAttribute } from '@/types/dbdesign'
import { TYPE_OPTIONS } from './shared'

const EMPTY_ATTR: DbEntityAttribute = {
  name: '',
  type: 'string',
  required: true,
  nullable: false,
}

interface Props {
  attributes: DbEntityAttribute[]
  entityNames: string[]
  onChange: (next: DbEntityAttribute[]) => void
}

export function AttributeEditor({ attributes, entityNames, onChange }: Props) {
  const set = (index: number, patch: Partial<DbEntityAttribute>) =>
    onChange(attributes.map((attr, i) => (i === index ? { ...attr, ...patch } : attr)))

  return (
    <div className="space-y-2.5">
      {attributes.length === 0 && (
        <p className="rounded-md border border-dashed border-border px-3 py-3 text-[12.5px] text-text-subtle">
          No attributes yet. Add at least an <code className="font-mono">id</code> primary key for persisted entities.
        </p>
      )}

      {attributes.map((attr, index) => (
        <div key={index} className="rounded-md border border-border bg-surface-2/60 p-3">
          <div className="grid gap-2 sm:grid-cols-[1.2fr_1fr_88px_1fr_36px]">
            <Input
              value={attr.name}
              onChange={(e) => set(index, { name: e.target.value })}
              placeholder="attribute_name"
              aria-label={`Attribute ${index + 1} name`}
            />
            <Select
              value={attr.type}
              onChange={(e) => set(index, { type: e.target.value })}
              aria-label={`Attribute ${index + 1} type`}
            >
              {TYPE_OPTIONS.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </Select>
            <Input
              value={attr.length ?? ''}
              onChange={(e) => set(index, { length: e.target.value ? Number(e.target.value) : null })}
              placeholder="len"
              inputMode="numeric"
              aria-label={`Attribute ${index + 1} length`}
            />
            <Input
              value={attr.defaultValue ?? ''}
              onChange={(e) => set(index, { defaultValue: e.target.value })}
              placeholder="default (none)"
              aria-label={`Attribute ${index + 1} default`}
            />
            <Button
              size="icon"
              variant="ghost"
              aria-label={`Remove attribute ${attr.name || index + 1}`}
              onClick={() => onChange(attributes.filter((_, i) => i !== index))}
            >
              <Trash2 size={13} />
            </Button>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] text-text-secondary">
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                className="accent-[var(--accent)]"
                checked={!!attr.primaryKey}
                onChange={(e) => set(index, { primaryKey: e.target.checked, required: e.target.checked || attr.required, nullable: e.target.checked ? false : attr.nullable })}
              />
              primary key
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                className="accent-[var(--accent)]"
                checked={!!attr.unique}
                onChange={(e) => set(index, { unique: e.target.checked })}
              />
              unique
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                className="accent-[var(--accent)]"
                checked={attr.required}
                onChange={(e) => set(index, { required: e.target.checked, nullable: e.target.checked ? false : attr.nullable })}
              />
              required
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                className="accent-[var(--accent)]"
                checked={!!attr.foreignKey}
                onChange={(e) => set(index, { foreignKey: e.target.checked, references: e.target.checked ? attr.references ?? { entity: entityNames[0] ?? '', attribute: 'id' } : null })}
              />
              foreign key
            </label>
            {attr.foreignKey && (
              <Select
                className="h-7 w-auto min-w-32 text-[11.5px]"
                value={attr.references?.entity ?? ''}
                onChange={(e) => set(index, { references: { entity: e.target.value, attribute: attr.references?.attribute ?? 'id' } })}
                aria-label={`Attribute ${index + 1} referenced entity`}
              >
                <option value="">referenced entity…</option>
                {entityNames.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </Select>
            )}
            <Select
              className="h-7 w-auto min-w-28 text-[11.5px]"
              value={attr.sensitivity ?? 'internal'}
              onChange={(e) => set(index, { sensitivity: e.target.value })}
              aria-label={`Attribute ${index + 1} sensitivity`}
            >
              {['public', 'internal', 'confidential', 'pii', 'regulated'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </Select>
          </div>

          {attr.type === 'enum' && (
            <Input
              className="mt-2"
              value={(attr.enumValues ?? []).join(', ')}
              onChange={(e) =>
                set(index, {
                  enumValues: e.target.value
                    .split(',')
                    .map((v) => v.trim())
                    .filter(Boolean),
                })
              }
              placeholder="enum values, comma separated (e.g. active, blocked)"
              aria-label={`Attribute ${index + 1} enum values`}
            />
          )}

          <Input
            className="mt-2"
            value={attr.description ?? ''}
            onChange={(e) => set(index, { description: e.target.value })}
            placeholder="Description — what this attribute means in the business"
            aria-label={`Attribute ${index + 1} description`}
          />
        </div>
      ))}

      <Button
        size="sm"
        variant="secondary"
        icon={<Plus size={13} />}
        onClick={() => onChange([...attributes, { ...EMPTY_ATTR, name: '' }])}
      >
        Add attribute
      </Button>
    </div>
  )
}
