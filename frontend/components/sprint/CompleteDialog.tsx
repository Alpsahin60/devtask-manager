'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Field } from '@/components/ui/Field';
import { FormError } from '@/components/ui/States';
import { messageOf } from '@/lib/errors';

interface CompleteDialogProps {
  onComplete: (reviewNotes: string) => Promise<void>;
  onClose: () => void;
}

export const CompleteDialog = ({ onComplete, onClose }: CompleteDialogProps) => {
  const [notes, setNotes] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsBusy(true);
    setError(null);
    try {
      await onComplete(notes.trim());
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
      setIsBusy(false);
    }
  };

  return (
    <Dialog title="Sprint abschliessen" isDirty={notes.trim() !== ''} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p>Danach sind Standups, Retro und Review nur noch zum Lesen da.</p>
        <Field label="Review" hint="Was ist fertig geworden, was nicht? Freiwillig.">
          {(props) => (
            <textarea
              {...props}
              rows={5}
              maxLength={2000}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              className={`${props.className} py-2`}
            />
          )}
        </Field>
        <FormError message={error} />
        <div className="flex flex-wrap justify-end gap-2">
          <Button onClick={onClose}>Zurück</Button>
          <Button type="submit" variant="primary" isBusy={isBusy}>
            Sprint abschliessen
          </Button>
        </div>
      </form>
    </Dialog>
  );
};
