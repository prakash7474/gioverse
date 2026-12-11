import { Map as MapIcon } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { PageBody } from '@/components/layout/PageHeader'
import { Button } from '@/components/common/Button'
import { EmptyState } from '@/components/common/States'

export function NotFoundPage() {
  const navigate = useNavigate()
  return (
    <PageBody>
      <EmptyState
        icon={MapIcon}
        title="Page not found"
        description="The screen you are looking for does not exist in this workspace."
        action={
          <div className="flex gap-2">
            <Button variant="primary" size="sm" onClick={() => navigate('/')}>
              Back to dashboard
            </Button>
            <Button variant="secondary" size="sm" onClick={() => navigate(-1)}>
              Go back
            </Button>
          </div>
        }
      />
    </PageBody>
  )
}
