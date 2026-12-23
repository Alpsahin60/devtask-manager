'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Icon } from '@/components/ui/Icon';
import { FormError } from '@/components/ui/States';
import { useAuth } from '@/hooks/useAuth';
import { messageOf } from '@/lib/errors';

// Same rules as registerSchema in the API.
const PASSWORD_RULES = [
  { label: 'mindestens 8 Zeichen', pattern: /^.{8,}$/ },
  { label: 'ein Klein- und ein Grossbuchstabe', pattern: /^(?=.*[a-z])(?=.*[A-Z])/ },
  { label: 'eine Ziffer', pattern: /\d/ },
  { label: 'eines dieser Zeichen: @ $ ! % * ? &', pattern: /[@$!%*?&]/ },
];

const schema = z.object({
  name: z.string().trim().min(2, 'Mindestens 2 Zeichen.').max(50, 'Höchstens 50 Zeichen.'),
  email: z.email('Gib eine gültige E-Mail-Adresse ein.'),
  password: z
    .string()
    .max(72, 'Höchstens 72 Zeichen.')
    .refine(
      (value) => PASSWORD_RULES.every(({ pattern }) => pattern.test(value)),
      'Das Passwort erfüllt noch nicht alle Punkte.'
    )
    .refine(
      (value) => /^[A-Za-z\d@$!%*?&]/.test(value),
      'Das erste Zeichen muss ein Buchstabe, eine Ziffer oder eines von @ $ ! % * ? & sein.'
    ),
});

type RegisterFormValues = z.infer<typeof schema>;

export const RegisterForm = () => {
  const { register: createAccount } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '', password: '' },
  });
  const password = useWatch({ control, name: 'password' });

  const submit = async (values: RegisterFormValues) => {
    setError(null);
    try {
      await createAccount(values.name, values.email, values.password);
    } catch (failure) {
      setError(messageOf(failure));
    }
  };

  return (
    <>
      <h1 className="text-2xl font-bold">Konto erstellen</h1>

      <form noValidate onSubmit={handleSubmit(submit)} className="mt-6 space-y-4">
        <Field label="Name" error={errors.name?.message}>
          {(props) => (
            <input
              {...props}
              {...register('name')}
              autoComplete="name"
              className={`${props.className} h-11`}
            />
          )}
        </Field>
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
        <div>
          <Field label="Passwort" error={errors.password?.message}>
            {(props) => (
              <input
                {...props}
                {...register('password')}
                type="password"
                autoComplete="new-password"
                aria-describedby={`passwortregeln ${props['aria-describedby'] ?? ''}`}
                className={`${props.className} h-11`}
              />
            )}
          </Field>
          <ul id="passwortregeln" className="mt-2 space-y-0.5 text-sm text-muted">
            {PASSWORD_RULES.map(({ label, pattern }) => {
              const isMet = pattern.test(password);
              return (
                <li key={label} className={`flex items-center gap-2 ${isMet ? 'text-accent' : ''}`}>
                  <span className="grid h-4 w-4 place-items-center">
                    {isMet ? <Icon name="check" /> : <span className="h-1 w-1 rounded-full bg-current" />}
                  </span>
                  {label}
                  {isMet && <span className="sr-only">, erfüllt</span>}
                </li>
              );
            })}
          </ul>
        </div>
        <FormError message={error} />
        <Button type="submit" variant="primary" isBusy={isSubmitting} className="w-full">
          {isSubmitting ? 'Konto wird erstellt …' : 'Konto erstellen'}
        </Button>
      </form>

      <p className="mt-4">
        Schon ein Konto?{' '}
        <Link href="/login" className="link">
          Anmelden
        </Link>
      </p>
    </>
  );
};
