import type { Metadata } from 'next';
import Link from 'next/link';
import { DemoButton } from '@/components/DemoButton';
import { Screenshot } from '@/components/start/Screenshot';
import boardDark from '@/components/start/board-dark.webp';
import boardLight from '@/components/start/board-light.webp';
import phoneDark from '@/components/start/board-phone-dark.webp';
import phoneLight from '@/components/start/board-phone-light.webp';
import sprintDark from '@/components/start/sprint-dark.webp';
import sprintLight from '@/components/start/sprint-light.webp';
import sprintPhoneDark from '@/components/start/sprint-phone-dark.webp';
import sprintPhoneLight from '@/components/start/sprint-phone-light.webp';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { Wordmark } from '@/components/ui/Wordmark';

const REPOSITORY = 'https://github.com/Alpsahin60/devtask-manager';

export const metadata: Metadata = { title: { absolute: 'DevTask Manager: Aufgabenboard mit Sprints' } };

const FACTS = [
  {
    title: 'Mit Maus, Finger oder Tastatur',
    text: 'Aufgaben lassen sich ziehen, per Menü verschieben oder nur mit den Pfeiltasten bewegen. Ein Screenreader sagt dabei auf Deutsch an, wo die Karte gerade liegt.',
  },
  {
    title: 'Gelöscht heisst nicht gleich weg',
    text: 'Nach dem Löschen bleiben ein paar Sekunden für «Rückgängig». Halb ausgefüllte Formulare gehen nicht aus Versehen verloren.',
  },
  {
    title: 'Auf dem eigenen Server',
    text: 'Frontend, API und Datenbank laufen dort, wo du willst. Die Oberfläche lädt nichts von Dritten, auch keine Schriften, und zählt keine Besuche.',
  },
];

export default function StartPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <header className="flex h-16 items-center gap-2">
        <Wordmark />
        <div className="ml-auto flex items-center gap-1">
          <ThemeToggle />
          <Link href="/login" className="rounded px-3 py-1.5 font-semibold hover:bg-sunken">
            Anmelden
          </Link>
        </div>
      </header>

      <main>
        <section className="grid items-end gap-x-12 gap-y-6 pb-10 pt-12 sm:pt-20 lg:grid-cols-[3fr_2fr]">
          <h1 className="text-3xl font-bold">Sehen, was heute dran ist.</h1>
          <div>
            <p className="mb-5 text-lg">
              Ein Aufgabenboard für die eigene Arbeit. Es zeigt, wo du im Sprint stehst, was fällig ist und
              was dich gestern aufgehalten hat.
            </p>
            <DemoButton variant="primary" />
            <p className="mt-2 text-muted">Ohne Konto, mit Beispieldaten.</p>
          </div>
        </section>

        <Screenshot
          light={boardLight}
          dark={boardDark}
          phoneLight={phoneLight}
          phoneDark={phoneDark}
          sizes="(min-width: 1152px) 1104px, 100vw"
          alt="Das Board: oben die Tage des laufenden Sprints mit dem heutigen in Gelb, darunter die Spalten Offen, In Arbeit und Erledigt."
        />

        <section className="grid items-center gap-x-12 gap-y-8 py-20 lg:grid-cols-[2fr_3fr]">
          <div>
            <h2 className="text-2xl font-bold">Zwei Wochen, Tag für Tag</h2>
            <p className="mt-3 text-lg">
              Jeder Sprint ist eine Leiste aus Tagen. Ein Klick auf einen Tag öffnet den Standup dazu: was
              geschafft ist, was ansteht, was hindert. Die Retro füllt sich nebenbei und bleibt nach dem
              Abschluss lesbar.
            </p>
          </div>
          <Screenshot
            light={sprintLight}
            dark={sprintDark}
            phoneLight={sprintPhoneLight}
            phoneDark={sprintPhoneDark}
            sizes="(min-width: 1024px) 640px, 100vw"
            alt="Ein laufender Sprint mit der Tagesleiste und dem Standup für den heutigen Tag."
          />
        </section>

        <section
          aria-label="Eigenschaften"
          className="grid gap-x-10 gap-y-8 border-t border-line py-14 md:grid-cols-3"
        >
          {FACTS.map(({ title, text }) => (
            <div key={title}>
              <h2 className="text-lg font-bold">{title}</h2>
              <p className="mt-1 text-muted">{text}</p>
            </div>
          ))}
        </section>
      </main>

      <footer className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2 border-t border-line py-8">
        <p>
          Quelloffen unter MIT-Lizenz.{' '}
          <a href={REPOSITORY} className="link">
            Code und Aufbau auf GitHub
          </a>
        </p>
        <p className="text-muted">Entwickelt von Alp Sahin</p>
      </footer>
    </div>
  );
}
