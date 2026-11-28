import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Mail, Lock } from 'lucide-react';
import { AuthLayout, SimulatedAuthNotice } from './AuthLayout';
import { Button } from '@/components/ui/Button';
import { Checkbox, Field, Input } from '@/components/ui/Form';
import { DEMO_USER, useAuth } from '@/context/AuthContext';
import { hasErrors, validateEmail, validatePassword, type Errors } from '@/lib/validation';

interface Values {
  email: string;
  password: string;
}

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/app';

  const [values, setValues] = useState<Values>({ email: '', password: '' });
  const [errors, setErrors] = useState<Errors<Values>>({});
  const [touched, setTouched] = useState(false);
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const validate = (v: Values) => ({ email: validateEmail(v.email), password: validatePassword(v.password) });

  const set = (k: keyof Values) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = { ...values, [k]: e.target.value };
    setValues(next);
    if (touched) setErrors(validate(next));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    setFormError(null);
    const errs = validate(values);
    setErrors(errs);
    if (hasErrors(errs)) return;
    setSubmitting(true);
    try {
      await login(values.email.trim(), values.password);
      navigate(from, { replace: true });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Sign in failed.');
      setSubmitting(false);
    }
  };

  const useDemo = () => {
    setValues({ email: DEMO_USER.email, password: 'demo-password' });
    setErrors({});
  };

  return (
    <AuthLayout
      title="Sign in to GUARDIAN"
      subtitle="Welcome back. Sign in to your workspace."
      footer={
        <>
          New to GUARDIAN?{' '}
          <Link to="/signup" className="font-medium text-accent hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <SimulatedAuthNotice />
        {formError && (
          <p role="alert" className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
            {formError}
          </p>
        )}
        <Field label="Work email" error={errors.email}>
          {(id, d, invalid) => <Input id={id} type="email" autoComplete="email" value={values.email} onChange={set('email')} aria-describedby={d} invalid={invalid} leading={<Mail className="h-4 w-4" />} placeholder="you@company.com" />}
        </Field>
        <Field
          label="Password"
          error={errors.password}
          labelAction={
            <Link to="/forgot-password" className="text-xs text-accent hover:underline">
              Forgot password?
            </Link>
          }
        >
          {(id, d, invalid) => (
            <div className="relative">
              <Input id={id} type={show ? 'text' : 'password'} autoComplete="current-password" value={values.password} onChange={set('password')} aria-describedby={d} invalid={invalid} leading={<Lock className="h-4 w-4" />} className="pr-10" />
              <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-fg-subtle hover:text-fg" aria-label={show ? 'Hide password' : 'Show password'}>
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          )}
        </Field>
        <Checkbox label="Keep me signed in on this device" checked={remember} onChange={setRemember} />
        <Button type="submit" className="w-full" size="lg" loading={submitting}>
          Sign in
        </Button>
        <div className="relative py-1 text-center">
          <span className="absolute inset-x-0 top-1/2 h-px bg-line" aria-hidden />
          <span className="relative bg-canvas px-3 text-xs text-fg-subtle">or</span>
        </div>
        <Button variant="secondary" className="w-full" size="lg" onClick={useDemo}>
          Fill in demo account
        </Button>
      </form>
    </AuthLayout>
  );
}
