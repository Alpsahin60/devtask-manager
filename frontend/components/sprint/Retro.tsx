'use client';

import { useState } from 'react';
import type { RetroCategory, RetroInput, RetroItem } from '@/types';
import { Button } from '@/components/ui/Button';
import { Menu } from '@/components/ui/Menu';
import { messageOf } from '@/lib/errors';
import { RETRO_CATEGORIES, RETRO_LABEL } from '@/lib/sprints';

const LIMIT = 500;
const INPUT =
  'w-full rounded border border-edge bg-surface px-3 py-2 placeholder:text-muted [field-sizing:content]';

const submitOnEnter = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
  if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
  event.preventDefault();
  event.currentTarget.form?.requestSubmit();
};

interface NoteFormProps {
  label: string;
  initial?: string;
  submitLabel: string;
  onSubmit: (content: string) => Promise<void>;
  onCancel?: () => void;
}

const NoteForm = ({ label, initial = '', submitLabel, onSubmit, onCancel }: NoteFormProps) => {
  const [content, setContent] = useState(initial);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!content.trim() || isBusy) return;
    setIsBusy(true);
    setError(null);
    try {
      await onSubmit(content.trim());
      setContent('');
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <form onSubmit={submit}>
      <textarea
        aria-label={label}
        placeholder={onCancel ? undefined : 'Notiz hinzufügen'}
        autoFocus={onCancel !== undefined}
        rows={1}
        maxLength={LIMIT}
        value={content}
        onChange={(event) => setContent(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') onCancel?.();
          submitOnEnter(event);
        }}
        className={INPUT}
      />
      {error && (
        <p role="alert" className="mt-1 text-sm text-danger">
          {error}
        </p>
      )}
      {(content.trim() || onCancel) && (
        <div className="mt-2 flex gap-2">
          <Button type="submit" variant="primary" isBusy={isBusy}>
            {submitLabel}
          </Button>
          {onCancel && <Button onClick={onCancel}>Abbrechen</Button>}
        </div>
      )}
    </form>
  );
};

interface RetroProps {
  items: RetroItem[];
  isEditable: boolean;
  onAdd: (input: RetroInput) => Promise<void>;
  onChange: (item: RetroItem, patch: Partial<RetroInput>) => Promise<void>;
  onMove: (item: RetroItem, category: RetroCategory) => void;
  onDelete: (item: RetroItem) => void;
}

export const Retro = ({ items, isEditable, onAdd, onChange, onMove, onDelete }: RetroProps) => {
  const [editedId, setEditedId] = useState<string | null>(null);

  return (
    <section aria-labelledby="retro">
      <h2 id="retro" className="text-xl font-bold">
        Retro
      </h2>
      <div className="mt-3 grid gap-3 md:grid-cols-3">
        {RETRO_CATEGORIES.map((category) => {
          const notes = items.filter((item) => item.category === category);
          const label = RETRO_LABEL[category];
          return (
            <section
              key={category}
              aria-labelledby={`retro-${category}`}
              className="rounded-md bg-sunken p-2"
            >
              <h3 id={`retro-${category}`} className="px-3 pb-2 pt-1 text-lg font-bold">
                {label}
              </h3>
              {notes.length === 0 && !isEditable && <p className="px-3 pb-2 text-muted">Nichts notiert.</p>}
              <ul className="space-y-1.5">
                {notes.map((item) => (
                  <li
                    key={item._id}
                    className="relative flex rounded border border-line bg-surface has-[[aria-expanded=true]]:z-10"
                  >
                    {editedId === item._id ? (
                      <div className="flex-1 p-2">
                        <NoteForm
                          label="Notiz bearbeiten"
                          initial={item.content}
                          submitLabel="Speichern"
                          onCancel={() => setEditedId(null)}
                          onSubmit={async (content) => {
                            await onChange(item, { content });
                            setEditedId(null);
                          }}
                        />
                      </div>
                    ) : (
                      <>
                        <p className="min-w-0 flex-1 whitespace-pre-wrap py-2.5 pl-3 pr-3 [overflow-wrap:anywhere]">
                          {item.content}
                        </p>
                        {isEditable && (
                          <div className="p-0.5">
                            <Menu
                              label={`Aktionen für ${item.content.slice(0, 40)}`}
                              groups={[
                                RETRO_CATEGORIES.filter((other) => other !== category).map((other) => ({
                                  label: `Nach «${RETRO_LABEL[other]}» verschieben`,
                                  onSelect: () => onMove(item, other),
                                })),
                                [
                                  { label: 'Bearbeiten', onSelect: () => setEditedId(item._id) },
                                  { label: 'Löschen', onSelect: () => onDelete(item), isDanger: true },
                                ],
                              ]}
                            />
                          </div>
                        )}
                      </>
                    )}
                  </li>
                ))}
              </ul>
              {isEditable && (
                <div className={notes.length > 0 ? 'mt-1.5' : undefined}>
                  <NoteForm
                    label={`Neue Notiz in «${label}»`}
                    submitLabel="Hinzufügen"
                    onSubmit={(content) => onAdd({ category, content })}
                  />
                </div>
              )}
            </section>
          );
        })}
      </div>
    </section>
  );
};
