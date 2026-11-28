import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthLayout, SimulatedAuthNotice } from './AuthLayout';
import { Button } from '@/components/ui/Button';
import { Checkbox, Field, Input } from '@/components/ui/Form';
import { useAuth } from '@/context/AuthContext';
import { usePreferences } from '@/context/PreferencesContext';
import { useToast } from '@/context/ToastContext';
import { hasErrors, passwordStrength, validateEmail, validatePassword, validateRequired, type Errors } from '@/lib/validation';
import { cn } from '@/lib/utils';

interface Values {
  name: string;
  email: string;
  company: string;
  password: string;
  confirm: string;
  terms: boolean;
}

const STRENGTH_COLORS = ['bg-danger', 'bg-danger', 'bg-warning', 'bg-success', 'bg-success'];

export default function SignupPage() {
  const { signup } = useAuth();
  const { prefs, update } = usePreferences();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [values, setValues] = useState<Values>({ name: '', email: '', company: '', password: '', confirm: '', terms: false });
  const [errors, setErrors] = useState<Errors<Values>>({});
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const validate = (v: Values): Errors<Values> => ({
    name: validateRequired(v.name, 'Full name', 2),
    email: validateEmail(v.email),
    company: validateRequired(v.company, 'Company', 2),
    password: validatePassword(v.password, true),
    confirm: !v.confirm ? 'Please confirm your password.' : v.confirm !== v.password ? 'Passwords do not match.' : undefined,
    terms: v.terms ? undefined : 'You must accept the terms to continue.',
  });

  const change = (next: Values) => {
    setValues(next);
    if (touched) setErrors(validate(next));
  };
  const set = (k: Exclude<keyof Values, 'terms'>) => (e: ChangeEvent<HTMLInputElement>) => change({ ...values, [k]: e.target.value });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    const errs = validate(values);
    setErrors(errs);
    if (hasErrors(errs)) return;
    setSubmitting(true);
    await signup(values.name.trim(), values.email.trim(), values.password);
    update('workspace', { ...prefs.workspace, name: values.company.trim() });
    toast({ title: 'Demo workspace ready', description: 'You are viewing sample data. No real workflows are connected.', tone: 'info' });
    navigate('/app', { replace: true });
  };

  const strength = passwordStrength(values.password);

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Set up a demo workspace pre-loaded with sample workflows."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-accent hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <SimulatedAuthNotice />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" error={errors.name}>
            {(id, d, invalid) => <Input id={id} autoComplete="name" value={values.name} onChange={set('name')} aria-describedby={d} invalid={invalid} />}
          </Field>
          <Field label="Company" error={errors.company}>
            {(id, d, invalid) => <Input id={id} autoComplete="organization" value={values.company} onChange={set('company')} aria-describedby={d} invalid={invalid} />}
          </Field>
        </div>
        <Field label="Work email" error={errors.email}>
          {(id, d, invalid) => <Input id={id} type="email" autoComplete="email" value={values.email} onChange={set('email')} aria-describedby={d} invalid={invalid} placeholder="you@company.com" />}
        </Field>
        <Field label="Password" error={errors.password} hint="At least 8 characters, including a letter and a number.">
          {(id, d, invalid) => (
            <div>
              <Input id={id} type="password" autoComplete="new-password" value={values.password} onChange={set('password')} aria-describedby={d} invalid={invalid} />
              {values.password && (
                <div className="mt-2 flex items-center gap-2" aria-live="polite">
                  <div className="flex flex-1 gap-1" aria-hidden>
                    {[0, 1, 2, 3].map((i) => (
                      <span key={i} className={cn('h-1 flex-1 rounded-full', i < strength.score ? STRENGTH_COLORS[strength.score] : 'bg-surface-3')} />
                    ))}
                  </div>
                  <span className="w-16 text-right text-2xs text-fg-subtle">{strength.label}</span>
                </div>
              )}
            </div>
          )}
        </Field>
        <Field label="Confirm password" error={errors.confirm}>
          {(id, d, invalid) => <Input id={id} type="password" autoComplete="new-password" value={values.confirm} onChange={set('confirm')} aria-describedby={d} invalid={invalid} />}
        </Field>
        <div>
          <Checkbox checked={values.terms} onChange={(v) => change({ ...values, terms: v })} label="I understand this is a demo with sample data and accept the terms of use." />
          {errors.terms && (
            <p role="alert" className="mt-1.5 text-xs text-danger">
              {errors.terms}
            </p>
          )}
        </div>
        <Button type="submit" size="lg" className="w-full" loading={submitting}>
          Create account
        </Button>
      </form>
    </AuthLayout>
  );
}
