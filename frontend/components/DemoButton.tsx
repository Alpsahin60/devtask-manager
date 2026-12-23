'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { messageOf } from '@/lib/errors';
import { Button } from './ui/Button';
import { FormError } from './ui/States';

export const DemoButton = ({ variant }: { variant: 'primary' | 'secondary' }) => {
  const { startDemo } = useAuth();
  const router = useRouter();
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = async () => {
    setIsBusy(true);
    setError(null);
    try {
      await startDemo();
      router.push('/dashboard');
    } catch (failure) {
      setError(messageOf(failure));
      setIsBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <Button variant={variant} isBusy={isBusy} onClick={start}>
        {isBusy ? 'Demo wird geöffnet …' : 'Demo öffnen'}
      </Button>
      <FormError message={error} />
    </div>
  );
};
