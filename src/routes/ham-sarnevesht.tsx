import { createFileRoute } from '@tanstack/react-router'
import { HamSarnevesht } from '../components/ham-sarnevesht/HamSarnevesht'
export const Route = createFileRoute('/ham-sarnevesht')({
  head: () => ({ meta: [{ title: 'هم‌سرنوشت | برای آینده روشن ایران' }] }),
  component: HamSarnevesht,
})
