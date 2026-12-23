import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Seite nicht gefunden' };

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-4 py-24 sm:px-6">
      <h1 className="text-2xl font-bold">Diese Seite gibt es nicht</h1>
      <p className="mt-2">
        Vielleicht ist der Link veraltet.{' '}
        <Link href="/dashboard" className="link">
          Zum Board
        </Link>
      </p>
    </main>
  );
}
