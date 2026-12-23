'use client';

import { Suspense, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { Wordmark } from '@/components/ui/Wordmark';

/** Leaves the page as soon as there is a session. */
const ForwardWhenSignedIn = () => {
  const { state } = useAuth();
  const router = useRouter();
  const wanted = useSearchParams().get('weiter') ?? '';
  // Only paths inside the workspace, so a link cannot lead to another site.
  const target = /^\/dashboard(?:[/?]|$)/.test(wanted) ? wanted : '/dashboard';

  useEffect(() => {
    if (state.status === 'signed-in') router.replace(target);
  }, [state.status, router, target]);

  return null;
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <Suspense>
        <ForwardWhenSignedIn />
      </Suspense>
      <header className="flex h-14 items-center justify-between px-4 sm:px-6">
        <Link href="/" className="rounded">
          <Wordmark />
        </Link>
        <ThemeToggle />
      </header>
      <main className="mx-auto w-full max-w-md px-4 pb-16 pt-8 sm:pt-16">{children}</main>
    </div>
  );
}
