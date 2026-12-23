'use client';

import { useState } from 'react';
import type { StandupEntry, StandupInput } from '@/types';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { FormError } from '@/components/ui/States';
import { useToast } from '@/hooks/useToast';
import { dayOf, formatLong, toIso, type Day } from '@/lib/dates';
import { messageOf } from '@/lib/errors';

type Notes = Omit<StandupInput, 'date'>;

const QUESTIONS: { key: keyof Notes; label: string }[] = [
  { key: 'yesterday', label: 'Was habe ich zuletzt geschafft?' },
  { key: 'today', label: 'Was mache ich an diesem Tag?' },
  { key: 'blockers', label: 'Was hindert mich?' },
];

const notesOf = (entry?: StandupEntry): Notes => ({
  yesterday: entry?.yesterday ?? '',
  today: entry?.today ?? '',
  blockers: entry?.blockers ?? '',
});

interface StandupEditorProps {
  day: Day;
  entry?: StandupEntry;
  previous?: StandupEntry;
  draft?: Notes;
  onDraft: (notes: Notes | undefined) => void;
  onSave: (input: StandupInput) => Promise<void>;
}

const StandupEditor = ({ day, entry, previous, draft, onDraft, onSave }: StandupEditorProps) => {
  const { show } = useToast();
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const notes = draft ?? notesOf(entry);
  const isEmpty = Object.values(notes).every((text) => !text.trim());

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isEmpty && !entry) {
      setError('Schreib mindestens zu einer Frage etwas auf.');
      return;
    }
    setIsBusy(true);
    setError(null);
    try {
      await onSave({ date: toIso(day), ...notes });
      show({ message: 'Standup gespeichert.' });
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      {QUESTIONS.map(({ key, label }) => (
        <Field key={key} label={label}>
          {(props) => (
            <textarea
              {...props}
              rows={2}
              maxLength={500}
              value={notes[key]}
              onChange={(event) => onDraft({ ...notes, [key]: event.target.value })}
              className={`${props.className} py-2 [field-sizing:content] [min-height:4rem]`}
            />
          )}
        </Field>
      ))}
      <FormError message={error} />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" variant="primary" isBusy={isBusy}>
          {isBusy ? 'Wird gespeichert …' : 'Standup speichern'}
        </Button>
        {!notes.yesterday && previous?.today && (
          <Button variant="quiet" onClick={() => onDraft({ ...notes, yesterday: previous.today ?? '' })}>
            Letzten Plan übernehmen
          </Button>
        )}
      </div>
    </form>
  );
};

const StandupText = ({ entry }: { entry: StandupEntry }) => (
  <dl className="space-y-3">
    {QUESTIONS.map(({ key, label }) => (
      <div key={key}>
        <dt className="text-sm text-muted">{label}</dt>
        <dd className="whitespace-pre-wrap [overflow-wrap:anywhere]">{entry[key] || 'Nichts notiert.'}</dd>
      </div>
    ))}
  </dl>
);

interface StandupsProps {
  entries: StandupEntry[];
  day: Day;
  today: Day;
  isEditable: boolean;
  onSelect: (day: Day) => void;
  onSave: (input: StandupInput) => Promise<void>;
}

export const Standups = ({ entries, day, today, isEditable, onSelect, onSave }: StandupsProps) => {
  // Unsaved text survives a look at another day.
  const [drafts, setDrafts] = useState<Record<Day, Notes | undefined>>({});
  const sorted = [...entries].sort((a, b) => b.date.localeCompare(a.date));
  const entry = entries.find((candidate) => dayOf(candidate.date) === day);

  return (
    <section aria-labelledby="standup">
      <h2 id="standup" className="text-xl font-bold">
        Standup
      </h2>
      <div className="mt-3 grid gap-x-10 gap-y-8 lg:grid-cols-2">
        <div>
          <h3 aria-live="polite" className="mb-3 text-lg">
            {formatLong(day)}
            {day === today && (
              <span className="ml-2 rounded-sm bg-today px-1.5 font-semibold text-on-today">heute</span>
            )}
          </h3>
          {isEditable ? (
            <StandupEditor
              key={day}
              day={day}
              entry={entry}
              previous={sorted.find((candidate) => dayOf(candidate.date) < day)}
              draft={drafts[day]}
              onDraft={(notes) => setDrafts((all) => ({ ...all, [day]: notes }))}
              onSave={async (input) => {
                await onSave(input);
                setDrafts((all) => ({ ...all, [day]: undefined }));
              }}
            />
          ) : entry ? (
            <StandupText entry={entry} />
          ) : (
            <p className="text-muted">Für diesen Tag ist nichts notiert.</p>
          )}
        </div>
        <div>
          <h3 className="mb-1 text-lg">Bisher</h3>
          {sorted.length === 0 ? (
            <p className="text-muted">Noch keine Einträge.</p>
          ) : (
            <ol>
              {sorted.map((item) => {
                const itemDay = dayOf(item.date);
                return (
                  <li key={item._id} className="border-t border-line first:border-t-0">
                    <button
                      type="button"
                      aria-current={itemDay === day || undefined}
                      onClick={() => onSelect(itemDay)}
                      className="block w-full rounded px-2 py-2.5 text-left hover:bg-sunken aria-[current]:bg-surface"
                    >
                      <span className="font-semibold">{formatLong(itemDay)}</span>
                      <span className="line-clamp-2 text-muted [overflow-wrap:anywhere]">
                        {item.today || item.yesterday || 'Kein Plan notiert.'}
                      </span>
                      {item.blockers && (
                        <span className="line-clamp-2 [overflow-wrap:anywhere]">
                          <span className="text-muted">Hindernis:</span> {item.blockers}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </div>
    </section>
  );
};
