import { Compass } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/common/Button'
import { EmptyState } from '@/components/common/States'

export function NotFoundPage() {
  const navigate = useNavigate()
  return (
    <div className="flex h-full items-center justify-center p-6">
      <EmptyState icon={Compass} title="Page not found" description="This page doesn't exist or was moved. Head back to your dashboard to continue."
        action={<Button variant="primary" size="sm" onClick={() => navigate('/')}>Go to dashboard</Button>} />
    </div>
  )
}
