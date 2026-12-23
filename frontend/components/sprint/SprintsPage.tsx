'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { Sprint, SprintStatus } from '@/types';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Empty, Loading, LoadError } from '@/components/ui/States';
import { useAuth } from '@/hooks/useAuth';
import { useResource } from '@/hooks/useResource';
import { useToday } from '@/hooks/useToday';
import { dayOf, daysBetween, formatRange, sprintProgress, type Day } from '@/lib/dates';
import { defaultRange, SPRINT_STATUS_LABEL, suggestName } from '@/lib/sprints';
import { SprintDialog } from './SprintDialog';
import { SprintStrip } from './SprintStrip';

const NO_MARKS = new Map();
const LISTED: SprintStatus[] = ['planned', 'completed', 'cancelled'];

const Name = ({ sprint }: { sprint: Sprint }) => (
  <Link
    href={`/dashboard/scrum/${sprint._id}`}
    className="font-bold underline decoration-line decoration-2 underline-offset-4 hover:decoration-accent"
  >
    {sprint.name}
  </Link>
);

const ActiveRow = ({ sprint, today }: { sprint: Sprint; today: Day }) => {
  const start = dayOf(sprint.startDate);
  const end = dayOf(sprint.endDate);
  return (
    <section aria-labelledby="laufend" className="border-b border-line pb-8">
      <h2 id="laufend" className="text-xl">
        <Name sprint={sprint} />
      </h2>
      <p className="mb-3 mt-1 text-muted">
        Läuft vom {formatRange(start, end)}. {sprintProgress(start, end, today).text}.
      </p>
      <SprintStrip start={start} end={end} today={today} marks={NO_MARKS} />
      {sprint.goal && <p className="mt-3 max-w-[70ch] [overflow-wrap:anywhere]">{sprint.goal}</p>}
    </section>
  );
};

const Row = ({ sprint }: { sprint: Sprint }) => {
  const start = dayOf(sprint.startDate);
  const end = dayOf(sprint.endDate);
  return (
    <li className="grid gap-x-8 gap-y-0.5 border-t border-line py-3 sm:grid-cols-[minmax(0,1fr)_auto]">
      <div className="min-w-0">
        <h3 className="[overflow-wrap:anywhere]">
          <Name sprint={sprint} />
        </h3>
        {sprint.goal && (
          <p className="mt-0.5 line-clamp-2 max-w-[70ch] text-muted [overflow-wrap:anywhere]">
            {sprint.goal}
          </p>
        )}
      </div>
      <p className="text-muted sm:text-right">
        {formatRange(start, end)}
        <span className="block text-sm">{daysBetween(start, end) + 1} Tage</span>
      </p>
    </li>
  );
};

export const SprintsPage = () => {
  const { api } = useAuth();
  const router = useRouter();
  const today = useToday();
  const { state, retry } = useResource(api.sprints.list);
  const [isCreating, setIsCreating] = useState(false);

  if (state.status === 'loading') return <Loading label="Sprints werden geladen …" />;
  if (state.status === 'error') return <LoadError message={state.message} onRetry={retry} />;

  const sprints = state.data;
  const active = sprints.find((sprint) => sprint.status === 'active');
  const createButton = (
    <Button variant="primary" onClick={() => setIsCreating(true)}>
      <Icon name="plus" />
      Neuer Sprint
    </Button>
  );

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">Sprints</h1>
        {sprints.length > 0 && createButton}
      </div>

      {sprints.length === 0 && (
        <Empty title="Noch kein Sprint" action={createButton}>
          Ein Sprint gibt deiner Arbeit einen festen Zeitraum, meistens zwei Wochen. Währenddessen hältst du
          täglich kurz fest, was ansteht, und am Ende, was gut lief und was nicht.
        </Empty>
      )}

      {active && <ActiveRow sprint={active} today={today} />}

      {LISTED.map((status) => {
        const group = sprints.filter((sprint) => sprint.status === status);
        if (group.length === 0) return null;
        return (
          <section key={status} aria-labelledby={`gruppe-${status}`}>
            <h2 id={`gruppe-${status}`} className="mb-2 text-lg text-muted">
              {SPRINT_STATUS_LABEL[status]}
            </h2>
            <ul className="border-b border-line">
              {group.map((sprint) => (
                <Row key={sprint._id} sprint={sprint} />
              ))}
            </ul>
          </section>
        );
      })}

      {isCreating && (
        <SprintDialog
          suggestion={{ name: suggestName(sprints.map((sprint) => sprint.name)), ...defaultRange(today) }}
          onClose={() => setIsCreating(false)}
          onSave={async (input) => {
            const sprint = await api.sprints.create(input);
            router.push(`/dashboard/scrum/${sprint._id}`);
          }}
        />
      )}
    </div>
  );
};
