import type { Metadata } from 'next';
import { SprintsPage } from '@/components/sprint/SprintsPage';

export const metadata: Metadata = { title: 'Sprints' };

export default function Page() {
  return <SprintsPage />;
}
