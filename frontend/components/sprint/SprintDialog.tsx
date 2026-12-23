'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { Sprint, SprintInput } from '@/types';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Field } from '@/components/ui/Field';
import { FormError } from '@/components/ui/States';
import { dayOf, daysBetween, toIso, type Day } from '@/lib/dates';
import { messageOf } from '@/lib/errors';

const schema = z
  .object({
    name: z.string().trim().min(1, 'Gib dem Sprint einen Namen.').max(100, 'Höchstens 100 Zeichen.'),
    goal: z.string().max(500, 'Höchstens 500 Zeichen.'),
    start: z.string().min(1, 'Wähle ein Datum.'),
    end: z.string().min(1, 'Wähle ein Datum.'),
  })
  .refine(({ start, end }) => !start || !end || end > start, {
    message: 'Das Ende muss nach dem Start liegen.',
    path: ['end'],
  })
  .refine(({ start, end }) => !start || !end || daysBetween(start, end) <= 30, {
    message: 'Höchstens 30 Tage nach dem Start.',
    path: ['end'],
  });

type SprintForm = z.infer<typeof schema>;

interface SprintDialogProps {
  sprint?: Sprint;
  suggestion?: { name: string; start: Day; end: Day };
  onSave: (input: SprintInput) => Promise<void>;
  onClose: () => void;
}

export const SprintDialog = ({ sprint, suggestion, onSave, onClose }: SprintDialogProps) => {
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<SprintForm>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: sprint?.name ?? suggestion?.name ?? '',
      goal: sprint?.goal ?? '',
      start: sprint ? dayOf(sprint.startDate) : (suggestion?.start ?? ''),
      end: sprint ? dayOf(sprint.endDate) : (suggestion?.end ?? ''),
    },
  });

  // Once a sprint runs, its start is part of the record.
  const isStartFixed = sprint !== undefined && sprint.status !== 'planned';

  const submit = async ({ name, goal, start, end }: SprintForm) => {
    setError(null);
    try {
      await onSave({ name, goal: goal.trim(), startDate: toIso(start), endDate: toIso(end) });
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
    }
  };

  return (
    <Dialog title={sprint ? 'Sprint bearbeiten' : 'Neuer Sprint'} isDirty={isDirty} onClose={onClose}>
      <form noValidate onSubmit={handleSubmit(submit)} className="space-y-4">
        <Field label="Name" error={errors.name?.message}>
          {(props) => <input {...props} {...register('name')} className={`${props.className} h-10`} />}
        </Field>
        <Field label="Ziel" hint="Was soll am Ende fertig sein?" error={errors.goal?.message}>
          {(props) => (
            <textarea {...props} {...register('goal')} rows={3} className={`${props.className} py-2`} />
          )}
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field
            label="Start"
            error={errors.start?.message}
            hint={isStartFixed ? 'Fest, seit der Sprint läuft.' : undefined}
          >
            {(props) => (
              <input
                {...props}
                {...register('start')}
                type="date"
                readOnly={isStartFixed}
                className={`${props.className} h-10 read-only:bg-sunken`}
              />
            )}
          </Field>
          <Field label="Ende" error={errors.end?.message}>
            {(props) => (
              <input {...props} {...register('end')} type="date" className={`${props.className} h-10`} />
            )}
          </Field>
        </div>
        <FormError message={error} />
        <div className="flex justify-end gap-2 pt-1">
          <Button type="submit" variant="primary" isBusy={isSubmitting}>
            {isSubmitting ? 'Wird gespeichert …' : sprint ? 'Änderungen speichern' : 'Sprint anlegen'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
};
