'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { RetroCategory, RetroInput, RetroItem, SprintPatch, StandupInput } from '@/types';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Icon } from '@/components/ui/Icon';
import { Menu } from '@/components/ui/Menu';
import { Loading, LoadError } from '@/components/ui/States';
import { useAuth } from '@/hooks/useAuth';
import { useResource } from '@/hooks/useResource';
import { useToast } from '@/hooks/useToast';
import { useToday } from '@/hooks/useToday';
import { useUndoableDelete } from '@/hooks/useUndoableDelete';
import { dayOf, formatRange, sprintProgress, type Day } from '@/lib/dates';
import { messageOf } from '@/lib/errors';
import { nearestDay, SPRINT_STATUS_LABEL } from '@/lib/sprints';
import { CompleteDialog } from './CompleteDialog';
import { Retro } from './Retro';
import { SprintDialog } from './SprintDialog';
import { SprintStrip, type DayMark } from './SprintStrip';
import { Standups } from './Standups';

type OpenDialog = 'edit' | 'complete' | 'cancel' | 'delete' | null;

export const SprintPage = ({ id }: { id: string }) => {
  const { api } = useAuth();
  const { show } = useToast();
  const router = useRouter();
  const today = useToday();

  const load = useCallback(async () => {
    const [sprint, standups, retro] = await Promise.all([
      api.sprints.get(id),
      api.standups.list(id),
      api.retro.list(id),
    ]);
    return { sprint, standups, retro };
  }, [api, id]);
  const { state, retry, change } = useResource(load);

  const [chosenDay, setChosenDay] = useState<Day | null>(null);
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const [isStarting, setIsStarting] = useState(false);

  const removeNote = useCallback((noteId: string) => api.retro.remove(id, noteId), [api, id]);
  const deletion = useUndoableDelete(removeNote);

  const name = state.status === 'ready' ? state.data.sprint.name : null;
  useEffect(() => {
    if (name) document.title = `${name} – DevTask Manager`;
  }, [name]);

  const marks = useMemo(() => {
    const entries = state.status === 'ready' ? state.data.standups : [];
    return new Map<Day, DayMark>(
      entries.map((entry) => [dayOf(entry.date), { count: 1, text: 'Standup notiert' }])
    );
  }, [state]);

  const back = (
    <Link
      href="/dashboard/scrum"
      className="inline-flex items-center gap-1 rounded text-muted hover:text-ink"
    >
      <Icon name="back" />
      Alle Sprints
    </Link>
  );

  if (state.status === 'loading') return <Loading label="Sprint wird geladen …" />;
  if (state.status === 'error') {
    return (
      <div className="mx-auto max-w-5xl space-y-4">
        {back}
        <LoadError message={state.message} onRetry={retry} />
      </div>
    );
  }

  const { sprint, standups, retro } = state.data;
  const start = dayOf(sprint.startDate);
  const end = dayOf(sprint.endDate);
  const lastEntry = standups
    .map((entry) => dayOf(entry.date))
    .sort()
    .at(-1);
  const isActive = sprint.status === 'active';
  const isOver = sprint.status === 'completed' || sprint.status === 'cancelled';
  const day = chosenDay ?? (isActive ? nearestDay(start, end, today) : (lastEntry ?? start));

  const update = async (patch: SprintPatch) => {
    const saved = await api.sprints.update(id, patch);
    change((data) => ({ ...data, sprint: saved }));
  };

  const begin = async () => {
    setIsStarting(true);
    try {
      await update({ status: 'active' });
      show({ message: 'Der Sprint läuft.' });
    } catch (error) {
      show({ message: messageOf(error), tone: 'error' });
    } finally {
      setIsStarting(false);
    }
  };

  const saveStandup = async (input: StandupInput) => {
    const saved = await api.standups.save(id, input);
    change((data) => ({
      ...data,
      standups: [...data.standups.filter((entry) => entry._id !== saved._id), saved],
    }));
  };

  const addNote = async (input: RetroInput) => {
    const saved = await api.retro.create(id, input);
    change((data) => ({ ...data, retro: [...data.retro, saved] }));
  };

  const changeNote = async (item: RetroItem, patch: Partial<RetroInput>) => {
    const saved = await api.retro.update(id, item._id, patch);
    change((data) => ({
      ...data,
      retro: data.retro.map((other) => (other._id === saved._id ? saved : other)),
    }));
  };

  const moveNote = (item: RetroItem, category: RetroCategory) => {
    changeNote(item, { category }).catch((error: unknown) =>
      show({ message: `Nicht verschoben. ${messageOf(error)}`, tone: 'error' })
    );
  };

  return (
    <div className="mx-auto max-w-5xl space-y-10">
      <div>
        {back}
        <div className="mt-2 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold [overflow-wrap:anywhere]">{sprint.name}</h1>
            <p className="mt-1 text-muted">
              {SPRINT_STATUS_LABEL[sprint.status]}, {formatRange(start, end)}
              {!isOver && `. ${sprintProgress(start, end, today).text}`}.
            </p>
          </div>
          <div className="flex items-center gap-1">
            {sprint.status === 'planned' && (
              <Button variant="primary" isBusy={isStarting} onClick={begin}>
                Sprint starten
              </Button>
            )}
            {isActive && (
              <Button variant="primary" onClick={() => setDialog('complete')}>
                Sprint abschliessen
              </Button>
            )}
            <Menu
              label="Weitere Aktionen"
              groups={[
                ...(isOver
                  ? []
                  : [
                      [
                        { label: 'Bearbeiten', onSelect: () => setDialog('edit') },
                        { label: 'Sprint abbrechen', onSelect: () => setDialog('cancel') },
                      ],
                    ]),
                [{ label: 'Löschen', onSelect: () => setDialog('delete'), isDanger: true }],
              ]}
            />
          </div>
        </div>
        {sprint.goal && (
          <p className="mt-3 max-w-[70ch] whitespace-pre-wrap text-lg [overflow-wrap:anywhere]">
            {sprint.goal}
          </p>
        )}
        <div className="mt-5">
          <SprintStrip
            start={start}
            end={end}
            today={today}
            marks={marks}
            legend="Standup notiert"
            {...(sprint.status !== 'planned' && { selected: day, onSelect: setChosenDay })}
          />
        </div>
      </div>

      {sprint.status === 'planned' ? (
        <p className="max-w-[70ch] text-muted">Standup und Retro stehen bereit, sobald der Sprint läuft.</p>
      ) : (
        <>
          {sprint.reviewNotes && (
            <section aria-labelledby="review">
              <h2 id="review" className="text-xl font-bold">
                Review
              </h2>
              <p className="mt-2 max-w-[70ch] whitespace-pre-wrap [overflow-wrap:anywhere]">
                {sprint.reviewNotes}
              </p>
            </section>
          )}
          <Standups
            entries={standups}
            day={day}
            today={today}
            isEditable={isActive}
            onSelect={setChosenDay}
            onSave={saveStandup}
          />
          <Retro
            items={retro.filter((item) => !deletion.hidden.has(item._id))}
            isEditable={isActive}
            onAdd={addNote}
            onChange={changeNote}
            onMove={moveNote}
            onDelete={(item) => deletion.remove(item._id, 'Notiz gelöscht.')}
          />
        </>
      )}

      {dialog === 'edit' && (
        <SprintDialog
          sprint={sprint}
          onClose={() => setDialog(null)}
          // The server rejects any start date once the sprint runs, even the same one.
          onSave={({ startDate, ...rest }) => update(isActive ? rest : { startDate, ...rest })}
        />
      )}
      {dialog === 'complete' && (
        <CompleteDialog
          onClose={() => setDialog(null)}
          onComplete={async (reviewNotes) => {
            await update({ status: 'completed', ...(reviewNotes && { reviewNotes }) });
            show({ message: 'Sprint abgeschlossen.' });
          }}
        />
      )}
      {dialog === 'cancel' && (
        <ConfirmDialog
          title="Sprint abbrechen?"
          confirmLabel="Sprint abbrechen"
          onClose={() => setDialog(null)}
          onConfirm={() => update({ status: 'cancelled' })}
        >
          Er lässt sich danach nicht wieder starten. Standups und Retro bleiben lesbar.
        </ConfirmDialog>
      )}
      {dialog === 'delete' && (
        <ConfirmDialog
          title="Sprint löschen?"
          confirmLabel="Endgültig löschen"
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            await api.sprints.remove(id);
            show({ message: `«${sprint.name}» gelöscht.` });
            router.replace('/dashboard/scrum');
          }}
        >
          Alle Standups und Retro-Notizen dieses Sprints werden mitgelöscht. Die Aufgaben auf dem Board
          bleiben.
        </ConfirmDialog>
      )}
    </div>
  );
};
