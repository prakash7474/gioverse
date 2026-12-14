import { CheckCircle2, Download, FileDown, FileText, RefreshCw, Send, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Select, Textarea } from '@/components/common/Form'
import { Modal } from '@/components/common/Modal'
import { Skeleton } from '@/components/common/Spinner'
import { EmptyState, ErrorState } from '@/components/common/States'
import { useAsync } from '@/hooks/useAsync'
import { approveDocument, fetchLatestDocument, generateDocument, getDocument, listVersions, regenerateSections, submitDocument, updateSection } from '@/services/api'
import { downloadFile } from '@/services/client'
import type { SrsDocument } from '@/types'

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'srs'

export function SrsTab({ projectId, projectName, onChanged }: { projectId: string; projectName: string; onChanged: () => void }) {
  const { data: doc, loading, error, refetch } = useAsync(() => fetchLatestDocument(projectId), [projectId])
  const versions = useAsync(() => listVersions(projectId), [projectId])
  const [viewed, setViewed] = useState<SrsDocument | null>(null)
  const [editingKey, setEditingKey] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [regenOpen, setRegenOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)
  const [exporting, setExporting] = useState<'md' | 'pdf' | null>(null)

  const current = viewed ?? doc ?? null

  async function act(fn: () => Promise<unknown>, success: string) {
    setBusy(true); setErr(null); setOk(null)
    try { await fn(); setOk(success); refetch(); versions.refetch(); setViewed(null); onChanged() }
    catch (e) { setErr(e instanceof Error ? e.message : 'Action failed.') }
    finally { setBusy(false) }
  }

  async function saveSection(key: string) {
    if (!current) return
    setBusy(true); setErr(null); setOk(null)
    try {
      const updated = await updateSection(projectId, current.id, key, draft)
      setViewed(updated); refetch(); versions.refetch(); setEditingKey(null); setOk('Section saved. Editing an approved document reopens it for review.')
    } catch (e) { setErr(e instanceof Error ? e.message : 'Could not save the section.') }
    finally { setBusy(false) }
  }

  async function regenerate() {
    if (!current || selected.length === 0) return
    setBusy(true); setErr(null); setOk(null)
    try {
      const updated = await regenerateSections(projectId, current.id, selected)
      setViewed(updated); refetch(); versions.refetch(); setRegenOpen(false); setSelected([]); setOk(`${selected.length} section(s) regenerated from the current inventory.`)
    } catch (e) { setErr(e instanceof Error ? e.message : 'Regeneration failed.') }
    finally { setBusy(false) }
  }

  async function exportAs(format: 'md' | 'pdf') {
    if (!current) return
    setExporting(format); setErr(null)
    try {
      const ext = format === 'md' ? 'md' : 'pdf'
      const type = format === 'md' ? 'text/markdown' : 'application/pdf'
      await downloadFile(`/projects/${projectId}/documents/${current.id}/export/${ext}`, `srs-v${current.version}-${slug(projectName)}.${ext}`, type)
    } catch (e) { setErr(e instanceof Error ? e.message : 'Export failed.') }
    finally { setExporting(null) }
  }

  if (loading) return <Skeleton className="h-64" />
  if (error) return <div className="card"><ErrorState description={error} onRetry={refetch} /></div>

  if (!current) {
    return (
      <div className="card">
        <EmptyState icon={FileText} title="No SRS generated yet"
          description="Generate a Software Requirements Specification from the current inventory: roles, confirmed requirements, domain model, business rules, risks, and assumptions — each section clearly labeled as confirmed, proposed, or assumed."
          action={<Button variant="primary" icon={<Sparkles size={14} />} loading={busy} onClick={() => void act(() => generateDocument(projectId), 'SRS generated.')}>Generate SRS</Button>} />
        {err && <p className="px-5 pb-5 text-[12.5px] text-[var(--danger)]">{err}</p>}
      </div>
    )
  }

  const statusTone = current.status === 'approved' ? 'success' : current.status === 'in_review' ? 'warning' : 'neutral'

  return (
    <div className="space-y-4">
      <section className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-[14.5px] font-semibold text-text">v{current.version}: {current.title}</h3>
            <Badge tone={statusTone}>{current.status.replace('_', ' ')}</Badge>
          </div>
          <p className="mt-0.5 text-[11.5px] text-text-subtle">
            Generated {new Date(current.generatedAt).toLocaleString()}
            {current.approvedAt && <> · Approved {new Date(current.approvedAt).toLocaleString()}{current.approvedBy ? ` by ${current.approvedBy}` : ''}</>}
            {' '}· {current.sections.length} sections
            {current.sections.some((s) => s.edited) && <> · contains hand-edited sections</>}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={current.id} onChange={async (e) => { const v = (versions.data ?? []).find((x) => x.id === e.target.value); if (v) setViewed(await getDocument(projectId, v.id)) }} className="w-40" aria-label="Version">
            {(versions.data ?? []).map((v) => <option key={v.id} value={v.id}>Version {v.version} · {v.status}</option>)}
          </Select>
          <Button size="sm" variant="secondary" icon={<Sparkles size={13} />} loading={busy} onClick={() => void act(() => generateDocument(projectId), 'New SRS version generated.')}>New version</Button>
          <Button size="sm" variant="secondary" icon={<RefreshCw size={13} />} onClick={() => setRegenOpen(true)} disabled={!!busy}>Regenerate sections</Button>
          <Button size="sm" variant="secondary" icon={<Download size={13} />} loading={exporting === 'md'} onClick={() => void exportAs('md')}>Markdown</Button>
          <Button size="sm" variant="primary" icon={<FileDown size={13} />} loading={exporting === 'pdf'} onClick={() => void exportAs('pdf')}>PDF</Button>
        </div>
      </section>

      <section className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <p className="max-w-xl text-[12px] leading-relaxed text-text-secondary">
          Sections that were hand-edited are marked. Editing or regenerating an approved document moves it back to <strong className="text-text">in review</strong>.
        </p>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" icon={<Send size={13} />} loading={busy} disabled={current.status === 'in_review'} onClick={() => void act(() => submitDocument(projectId, current.id), 'Submitted for review.')}>Submit for review</Button>
          <Button size="sm" variant="primary" icon={<CheckCircle2 size={13} />} loading={busy} disabled={current.status === 'approved'} onClick={() => void act(() => approveDocument(projectId, current.id), 'SRS approved.')}>Approve</Button>
        </div>
      </section>

      {err && <p className="rounded-md bg-[var(--danger-soft)] px-3 py-2 text-[12.5px] text-[var(--danger)]">{err}</p>}
      {ok && <p className="rounded-md bg-[var(--success-soft)] px-3 py-2 text-[12.5px] text-[var(--success)]">{ok}</p>}

      <div className="space-y-3">
        {[...current.sections].sort((a, b) => a.order - b.order).map((s) => (
          <article key={s.id} className="card p-5">
            <div className="flex items-center justify-between gap-3">
              <h4 className="text-[13.5px] font-semibold text-text">{s.order + 1}. {s.title}</h4>
              <div className="flex items-center gap-2">
                {s.edited && <Badge tone="violet">hand-edited</Badge>}
                {editingKey !== s.key && <Button size="sm" variant="ghost" onClick={() => { setEditingKey(s.key); setDraft(s.content) }}>Edit</Button>}
              </div>
            </div>
            {editingKey === s.key ? (
              <div className="mt-3">
                <Textarea value={draft} onChange={(e) => setDraft(e.target.value)} className="min-h-48 font-mono text-[12px]" autoFocus />
                <div className="mt-2 flex gap-2">
                  <Button size="sm" variant="primary" loading={busy} onClick={() => void saveSection(s.key)}>Save section</Button>
                  <Button size="sm" variant="ghost" onClick={() => setEditingKey(null)}>Cancel</Button>
                </div>
              </div>
            ) : (
              <div className="mt-2.5 whitespace-pre-wrap text-[12.5px] leading-relaxed text-text-secondary">{s.content}</div>
            )}
          </article>
        ))}
      </div>

      <Modal open={regenOpen} onClose={() => setRegenOpen(false)} title="Regenerate sections" size="lg"
        description="Selected sections are rebuilt from the current project inventory. Other sections keep their current content."
        footer={<><Button variant="ghost" onClick={() => setRegenOpen(false)}>Cancel</Button><Button variant="primary" loading={busy} disabled={selected.length === 0} onClick={() => void regenerate()}>Regenerate {selected.length} section(s)</Button></>}>
        <label className="mb-3 block cursor-pointer rounded-md border border-border bg-surface-2 px-3 py-2">
          <input type="checkbox" className="mr-2 accent-[var(--accent)]" checked={selected.length === current.sections.length} onChange={(e) => setSelected(e.target.checked ? current.sections.map((s) => s.key) : [])} /> Select all
        </label>
        <div className="grid gap-1.5 sm:grid-cols-2">
          {current.sections.map((s) => (
            <label key={s.key} className="flex cursor-pointer items-center gap-2 rounded-md border border-border px-3 py-2 text-[12.5px] text-text-secondary has-[:checked]:border-[var(--accent-border)] has-[:checked]:bg-[var(--accent-soft)] has-[:checked]:text-[var(--accent-text)]">
              <input type="checkbox" className="accent-[var(--accent)]" checked={selected.includes(s.key)} onChange={(e) => setSelected((prev) => e.target.checked ? [...prev, s.key] : prev.filter((k) => k !== s.key))} />
              {s.order + 1}. {s.title}
            </label>
          ))}
        </div>
        {err && <p className="mt-3 rounded-md bg-[var(--danger-soft)] px-3 py-2 text-[12.5px] text-[var(--danger)]">{err}</p>}
      </Modal>
    </div>
  )
}
