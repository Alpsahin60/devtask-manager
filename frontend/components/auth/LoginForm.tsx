'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { DemoButton } from '@/components/DemoButton';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { FormError } from '@/components/ui/States';
import { useAuth } from '@/hooks/useAuth';
import { messageOf } from '@/lib/errors';

const schema = z.object({
  email: z.email('Gib deine E-Mail-Adresse ein.'),
  password: z.string().min(1, 'Gib dein Passwort ein.'),
});

type LoginFormValues = z.infer<typeof schema>;

export const LoginForm = () => {
  const { state, login } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } });

  const submit = async ({ email, password }: LoginFormValues) => {
    setError(null);
    try {
      await login(email, password);
    } catch (failure) {
      setError(messageOf(failure));
    }
  };

  const isExpired = state.status === 'signed-out' && state.reason === 'expired';

  return (
    <>
      <h1 className="text-2xl font-bold">Anmelden</h1>
      {isExpired && <p className="mt-2">Deine Sitzung ist abgelaufen. Melde dich wieder an.</p>}

      <form noValidate onSubmit={handleSubmit(submit)} className="mt-6 space-y-4">
        <Field label="E-Mail" error={errors.email?.message}>
          {(props) => (
            <input
              {...props}
              {...register('email')}
              type="email"
              autoComplete="email"
              className={`${props.className} h-11`}
            />
          )}
        </Field>
        <Field label="Passwort" error={errors.password?.message}>
          {(props) => (
            <input
              {...props}
              {...register('password')}
              type="password"
              autoComplete="current-password"
              className={`${props.className} h-11`}
            />
          )}
        </Field>
        <FormError message={error} />
        <Button type="submit" variant="primary" isBusy={isSubmitting} className="w-full">
          {isSubmitting ? 'Wird angemeldet …' : 'Anmelden'}
        </Button>
      </form>

      <p className="mt-4">
        Noch kein Konto?{' '}
        <Link href="/register" className="link">
          Konto erstellen
        </Link>
      </p>

      <section aria-labelledby="demo" className="mt-10 border-t border-line pt-6">
        <h2 id="demo" className="text-lg font-bold">
          Erst einmal umsehen?
        </h2>
        <p className="mb-4 mt-1 text-muted">
          Die Demo braucht kein Konto. Deine Änderungen darin bleiben in diesem Tab.
        </p>
        <DemoButton variant="secondary" />
      </section>
    </>
  );
};
