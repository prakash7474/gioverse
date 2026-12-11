import { ArrowUp, Database, Layers } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Dataset } from '@/types'
import { cn } from '@/utils/cn'
import { Button } from '@/components/common/Button'

interface ChatComposerProps {
  datasets: Dataset[]
  selectedDatasetIds: string[]
  onToggleDataset: (id: string) => void
  onSend: (content: string) => void
  busy: boolean
}

export function ChatComposer({
  datasets,
  selectedDatasetIds,
  onToggleDataset,
  onSend,
  busy,
}: ChatComposerProps) {
  const [value, setValue] = useState('')
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = '0px'
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`
  }, [value])

  const submit = () => {
    const content = value.trim()
    if (!content || busy) return
    onSend(content)
    setValue('')
  }

  return (
    <div className="rounded-xl border border-border bg-surface shadow-[var(--shadow-md)]">
      <div className="flex flex-wrap items-center gap-1.5 border-b border-border px-3 pt-2.5">
        <span className="flex items-center gap-1.5 pr-1 text-[11px] font-medium text-text-subtle">
          <Layers size={12} /> Datasets
        </span>
        {datasets.length === 0 && (
          <span className="text-[11.5px] text-text-subtle">
            none uploaded yet
          </span>
        )}
        {datasets.map((dataset) => {
          const active = selectedDatasetIds.includes(dataset.id)
          return (
            <button
              key={dataset.id}
              onClick={() => onToggleDataset(dataset.id)}
              title={dataset.name}
              className={cn(
                'flex max-w-[190px] cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors',
                active
                  ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                  : 'border-border bg-surface-2 text-text-secondary hover:border-border-strong hover:text-text',
              )}
            >
              <Database size={11} className="shrink-0" />
              <span className="truncate">{dataset.name}</span>
            </button>
          )
        })}
      </div>

      <div className="flex items-end gap-2 px-3 py-2.5">
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              submit()
            }
          }}
          rows={1}
          placeholder="Ask a spatial question, e.g. “Find all hospitals within 5 km of rivers.”"
          className="max-h-40 min-h-9 flex-1 resize-none bg-transparent py-1.5 text-[13.5px] leading-relaxed text-text outline-none placeholder:text-text-subtle"
        />
        <Button
          variant="primary"
          size="icon"
          onClick={submit}
          disabled={!value.trim() || busy}
          aria-label="Send message"
        >
          <ArrowUp size={16} strokeWidth={2.4} />
        </Button>
      </div>

      <p className="border-t border-border px-3.5 py-1.5 text-[10.5px] text-text-subtle">
        Enter to send · Shift+Enter for a new line · Workflows execute only after
        you confirm
      </p>
    </div>
  )
}
