import type { Metadata } from 'next';
import { SprintPage } from '@/components/sprint/SprintPage';

export const metadata: Metadata = { title: 'Sprint' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SprintPage key={id} id={id} />;
}
