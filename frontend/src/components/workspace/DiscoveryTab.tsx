import { Check, HelpCircle, Sparkles, X } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Textarea } from '@/components/common/Form'
import { Skeleton } from '@/components/common/Spinner'
import { EmptyState, ErrorState } from '@/components/common/States'
import { useAsync } from '@/hooks/useAsync'
import { acceptSuggestion, answerQuestion, dismissSuggestion, fetchDiscovery, runDiscovery } from '@/services/api'
import type { Suggestion } from '@/types'

const KIND_TONE: Record<Suggestion['kind'], 'accent' | 'danger' | 'warning' | 'violet'> = {
  feature: 'accent',
  risk: 'danger',
  assumption: 'warning',
  ambiguity: 'violet',
}

export function DiscoveryTab({ projectId, onChanged }: { projectId: string; onChanged: () => void }) {
  const { data: session, loading, error, refetch } = useAsync(() => fetchDiscovery(projectId), [projectId])
  const [running, setRunning] = useState(false)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [busyId, setBusyId] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  async function run() {
    setRunning(true); setErr(null)
    try { await runDiscovery(projectId); refetch(); onChanged() }
    catch (e) { setErr(e instanceof Error ? e.message : 'Discovery failed.') }
    finally { setRunning(false) }
  }

  async function saveAnswer(qid: string, status?: 'answered' | 'dismissed') {
    setBusyId(qid); setErr(null)
    try {
      const answer = answers[qid] ?? ''
      await answerQuestion(projectId, qid, answer, status ?? 'answered')
      refetch(); onChanged()
    } catch (e) { setErr(e instanceof Error ? e.message : 'Could not save the answer.') }
    finally { setBusyId(null) }
  }

  async function act(sid: string, kind: 'accept' | 'dismiss') {
    setBusyId(sid); setErr(null)
    try {
      if (kind === 'accept') await acceptSuggestion(projectId, sid)
      else await dismissSuggestion(projectId, sid)
      refetch(); onChanged()
    } catch (e) { setErr(e instanceof Error ? e.message : 'Action failed.') }
    finally { setBusyId(null) }
  }

  if (loading) return <div className="space-y-3"><Skeleton className="h-24" /><Skeleton className="h-24" /><Skeleton className="h-24" /></div>
  if (error) return <div className="card"><ErrorState description={error} onRetry={refetch} /></div>

  if (!session) {
    return (
      <div className="card">
        <EmptyState icon={Sparkles} title="No discovery session yet"
          description="Run AI discovery to generate clarifying questions, suggested requirements, risks, and assumptions from your project brief. Suggestions are never confirmed automatically — you review and accept each one."
          action={<Button variant="primary" icon={<Sparkles size={14} />} loading={running} onClick={() => void run()}>Run discovery</Button>} />
        {err && <p className="px-5 pb-5 text-[12.5px] text-[var(--danger)]">{err}</p>}
      </div>
    )
  }

  const open = session.questions.filter((q) => q.status === 'open')
  const answered = session.questions.filter((q) => q.status === 'answered')
  const proposed = session.suggestions.filter((s) => s.status === 'proposed')
  const decided = session.suggestions.filter((s) => s.status !== 'proposed')

  return (
    <div className="space-y-5">
      <section className="card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-2xl">
            <h3 className="flex items-center gap-2 text-[14px] font-semibold text-text"><Sparkles size={15} className="text-[var(--violet)]" /> Discovery summary</h3>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-text-secondary">{session.summary || 'No summary produced.'}</p>
            <p className="mt-2 text-[11px] text-text-subtle">Provider: {session.provider} · Status: {session.status} · {new Date(session.createdAt).toLocaleString()}</p>
          </div>
          <Button variant="secondary" size="sm" icon={<Sparkles size={13} />} loading={running} onClick={() => void run()}>Run again</Button>
        </div>
        {err && <p className="mt-3 rounded-md bg-[var(--danger-soft)] px-3 py-2 text-[12.5px] text-[var(--danger)]">{err}</p>}
      </section>

      <section>
        <h3 className="flex items-center gap-2 text-[14px] font-semibold text-text"><HelpCircle size={15} className="text-[var(--accent-text)]" /> Questions to clarify <Badge tone="warning">{open.length} open</Badge></h3>
        <div className="mt-3 space-y-3">
          {open.length === 0 && <p className="card px-4 py-4 text-[12.5px] text-text-secondary">No open questions. Run discovery again after updating the brief, or answer the questions below to move forward.</p>}
          {open.map((q) => (
            <article key={q.id} className="card p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="accent">{q.category}</Badge>
                <span className="text-[11px] text-text-subtle">{q.rationale}</span>
              </div>
              <p className="mt-2 text-[13.5px] font-medium text-text">{q.question}</p>
              <Textarea className="mt-3" placeholder="Your answer…" value={answers[q.id] ?? q.answer ?? ''} onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))} />
              <div className="mt-2.5 flex gap-2">
                <Button size="sm" variant="primary" icon={<Check size={13} />} loading={busyId === q.id} onClick={() => void saveAnswer(q.id)}>Save answer</Button>
                <Button size="sm" variant="ghost" icon={<X size={13} />} disabled={busyId === q.id} onClick={() => void saveAnswer(q.id, 'dismissed')}>Dismiss</Button>
              </div>
            </article>
          ))}
        </div>
        {answered.length > 0 && (
          <details className="mt-3">
            <summary className="cursor-pointer text-[12.5px] font-medium text-text-secondary">Answered ({answered.length})</summary>
            <div className="mt-2 space-y-2">
              {answered.map((q) => (
                <div key={q.id} className="card px-4 py-3 opacity-80">
                  <p className="text-[13px] font-medium text-text">{q.question}</p>
                  <p className="mt-1 text-[12.5px] text-text-secondary">{q.answer}</p>
                </div>
              ))}
            </div>
          </details>
        )}
      </section>

      <section>
        <h3 className="text-[14px] font-semibold text-text">Suggestions <Badge tone="violet">{proposed.length} awaiting review</Badge></h3>
        <p className="mt-1 text-[12px] text-text-subtle">Accepting a suggestion creates a <em>proposed</em> requirement, risk, or assumption — nothing becomes confirmed without your explicit edit.</p>
        <div className="mt-3 space-y-3">
          {proposed.length === 0 && <p className="card px-4 py-4 text-[12.5px] text-text-secondary">No pending suggestions.</p>}
          {proposed.map((s) => (
            <article key={s.id} className="card p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={KIND_TONE[s.kind]}>{s.kind}</Badge>
                <span className="text-[11px] text-text-subtle">{s.rationale}</span>
              </div>
              <p className="mt-2 text-[13.5px] font-medium text-text">{s.title}</p>
              <p className="mt-1 whitespace-pre-wrap text-[12.5px] leading-relaxed text-text-secondary">{s.description}</p>
              <div className="mt-3 flex gap-2">
                <Button size="sm" variant="primary" icon={<Check size={13} />} loading={busyId === s.id} onClick={() => void act(s.id, 'accept')}>Accept as proposed</Button>
                <Button size="sm" variant="ghost" icon={<X size={13} />} disabled={busyId === s.id} onClick={() => void act(s.id, 'dismiss')}>Dismiss</Button>
              </div>
            </article>
          ))}
        </div>
        {decided.length > 0 && (
          <details className="mt-3">
            <summary className="cursor-pointer text-[12.5px] font-medium text-text-secondary">Reviewed ({decided.length})</summary>
            <div className="mt-2 space-y-2">
              {decided.map((s) => (
                <div key={s.id} className="card flex items-center justify-between gap-3 px-4 py-2.5 opacity-70">
                  <span className="min-w-0 flex-1 truncate text-[12.5px] text-text-secondary">{s.title}</span>
                  <Badge tone={s.status === 'accepted' ? 'success' : 'neutral'}>{s.status}</Badge>
                </div>
              ))}
            </div>
          </details>
        )}
      </section>
    </div>
  )
}
