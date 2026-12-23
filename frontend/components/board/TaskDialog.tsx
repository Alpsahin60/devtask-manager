'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { Task, TaskInput } from '@/types';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Field } from '@/components/ui/Field';
import { FormError } from '@/components/ui/States';
import { dayOf, toIso } from '@/lib/dates';
import { messageOf } from '@/lib/errors';
import { PRIORITIES, PRIORITY_LABEL, STATUSES, STATUS_LABEL } from '@/lib/tasks';

const schema = z.object({
  title: z.string().trim().min(1, 'Gib der Aufgabe einen Titel.').max(100, 'Höchstens 100 Zeichen.'),
  description: z.string().max(500, 'Höchstens 500 Zeichen.'),
  status: z.enum(['todo', 'in-progress', 'done']),
  priority: z.enum(['high', 'medium', 'low']),
  deadline: z.string(),
});

type TaskForm = z.infer<typeof schema>;

interface TaskDialogProps {
  task?: Task;
  onSave: (input: TaskInput) => Promise<void>;
  onDelete?: () => void;
  onClose: () => void;
}

export const TaskDialog = ({ task, onSave, onDelete, onClose }: TaskDialogProps) => {
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<TaskForm>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: task?.title ?? '',
      description: task?.description ?? '',
      status: task?.status ?? 'todo',
      priority: task?.priority ?? 'medium',
      deadline: task?.deadline ? dayOf(task.deadline) : '',
    },
  });

  const submit = async ({ deadline, ...values }: TaskForm) => {
    setError(null);
    try {
      // Removing a deadline needs an explicit null, a new task just omits it.
      await onSave({ ...values, deadline: deadline ? toIso(deadline) : task ? null : undefined });
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
    }
  };

  return (
    <Dialog
      variant="side"
      title={task ? 'Aufgabe bearbeiten' : 'Neue Aufgabe'}
      isDirty={isDirty}
      onClose={onClose}
    >
      <form noValidate onSubmit={handleSubmit(submit)} className="space-y-4">
        <Field label="Titel" error={errors.title?.message}>
          {(props) => <input {...props} {...register('title')} className={`${props.className} h-10`} />}
        </Field>
        <Field label="Beschreibung" error={errors.description?.message}>
          {(props) => (
            <textarea
              {...props}
              {...register('description')}
              rows={6}
              className={`${props.className} resize-y py-2`}
            />
          )}
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Status">
            {(props) => (
              <select {...props} {...register('status')} className={`${props.className} h-10`}>
                {STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {STATUS_LABEL[status]}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Priorität">
            {(props) => (
              <select {...props} {...register('priority')} className={`${props.className} h-10`}>
                {PRIORITIES.map((priority) => (
                  <option key={priority} value={priority}>
                    {PRIORITY_LABEL[priority]}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>
        <Field label="Fällig am" hint="Leer lassen, wenn es keinen Termin gibt.">
          {(props) => (
            <input
              {...props}
              {...register('deadline')}
              type="date"
              className={`${props.className} h-10 max-w-48`}
            />
          )}
        </Field>
        <FormError message={error} />
        <div className="flex flex-wrap items-center gap-2 pt-2">
          <Button type="submit" variant="primary" isBusy={isSubmitting}>
            {isSubmitting ? 'Wird gespeichert …' : task ? 'Änderungen speichern' : 'Aufgabe anlegen'}
          </Button>
          {onDelete && (
            <Button variant="quiet" className="ml-auto text-danger" onClick={onDelete}>
              Löschen
            </Button>
          )}
        </div>
      </form>
    </Dialog>
  );
};
