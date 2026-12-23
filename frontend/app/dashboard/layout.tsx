'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { Loading, LoadError } from '@/components/ui/States';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { Wordmark } from '@/components/ui/Wordmark';

const NAVIGATION = [
  { href: '/dashboard', label: 'Board' },
  { href: '/dashboard/scrum', label: 'Sprints' },
];

const DemoNotice = () => {
  const { logout } = useAuth();
  return (
    <aside aria-label="Hinweis zur Demo" className="border-b border-line bg-sunken px-4 py-2 text-sm sm:px-6">
      <p>
        <strong>Demo:</strong> Du kannst alles ändern. Gespeichert wird nichts, nach dem Neuladen ist alles
        wie vorher.{' '}
        <button type="button" className="link" onClick={() => logout('/register')}>
          Eigenes Konto erstellen
        </button>
      </p>
    </aside>
  );
};

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const { state, logout, retry } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (state.status !== 'signed-out') return;
    if (state.reason === 'logout') router.replace(state.next);
    else router.replace(`/login?weiter=${encodeURIComponent(pathname + window.location.search)}`);
  }, [state, pathname, router]);

  const user = state.status === 'signed-in' ? state.user : null;

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#inhalt"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-40 focus:rounded focus:bg-accent focus:px-4 focus:py-2 focus:text-on-accent"
      >
        Zum Inhalt springen
      </a>
      {user?.isDemo && <DemoNotice />}
      <header className="flex h-14 items-center gap-3 border-b border-line bg-surface px-4 sm:gap-6 sm:px-6">
        <Link href="/dashboard" className="flex items-center self-stretch rounded">
          <Wordmark isShort />
        </Link>
        <nav aria-label="Bereiche" className="flex self-stretch">
          {NAVIGATION.map(({ href, label }) => {
            const isCurrent = href === '/dashboard' ? pathname === href : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={isCurrent ? 'page' : undefined}
                className={`flex items-center border-b-[3px] px-3 pt-[3px] font-semibold ${
                  isCurrent ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink'
                }`}
              >
                {label}
              </Link>
            );
          })}
        </nav>
        {user && (
          <div className="ml-auto flex min-w-0 items-center gap-1">
            <span className="mr-2 hidden truncate text-muted md:block" title={user.email}>
              {user.name}
            </span>
            <ThemeToggle />
            <button
              type="button"
              onClick={() => logout()}
              className="h-9 rounded px-3 font-semibold text-muted hover:bg-sunken hover:text-ink"
            >
              Abmelden
            </button>
          </div>
        )}
      </header>
      <main
        id="inhalt"
        tabIndex={-1}
        className="mx-auto w-full max-w-[96rem] flex-1 px-4 pb-24 pt-5 outline-none sm:px-6"
      >
        {state.status === 'unreachable' ? (
          <LoadError message={state.message} onRetry={retry} />
        ) : user ? (
          children
        ) : (
          <Loading label="Sitzung wird geprüft …" />
        )}
      </main>
    </div>
  );
}
