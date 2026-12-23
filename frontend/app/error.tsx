'use client';

import { Button } from '@/components/ui/Button';

export default function ErrorPage() {
  return (
    <main className="mx-auto max-w-xl px-4 py-24 sm:px-6">
      <h1 className="text-2xl font-bold">Diese Seite lässt sich nicht anzeigen</h1>
      <p className="mb-4 mt-2">
        Gespeicherte Daten sind davon nicht betroffen. Meistens hilft es, neu zu laden.
      </p>
      <Button variant="primary" onClick={() => window.location.reload()}>
        Neu laden
      </Button>
    </main>
  );
}
