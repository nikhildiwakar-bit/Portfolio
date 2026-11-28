import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, MailCheck } from 'lucide-react';
import { AuthLayout, SimulatedAuthNotice } from './AuthLayout';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Form';
import { useAuth } from '@/context/AuthContext';
import { validateEmail } from '@/lib/validation';

export default function ForgotPasswordPage() {
  const { requestPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const err = validateEmail(email);
    setError(err);
    if (err) return;
    setSubmitting(true);
    await requestPasswordReset(email.trim());
    setSubmitting(false);
    setSent(true);
  };

  const back = (
    <Link to="/login" className="inline-flex items-center gap-1.5 font-medium text-accent hover:underline">
      <ArrowLeft className="h-4 w-4" aria-hidden /> Back to sign in
    </Link>
  );

  if (sent) {
    return (
      <AuthLayout title="Check your email" footer={back}>
        <div className="card p-6 text-center">
          <MailCheck className="mx-auto h-8 w-8 text-accent" aria-hidden />
          <p className="mt-4 text-sm text-fg">
            If an account exists for <span className="font-medium">{email}</span>, a reset link would be sent.
          </p>
          <p className="mt-3 text-xs text-fg-subtle">Demo only — no email was actually sent. Password reset will be handled by the identity provider in Phase 2.</p>
          <Button variant="secondary" className="mt-5" onClick={() => setSent(false)}>
            Use a different email
          </Button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Reset your password" subtitle="Enter the email address associated with your account and we’ll send you a reset link." footer={back}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <SimulatedAuthNotice />
        <Field label="Work email" error={error}>
          {(id, d, invalid) => (
            <Input
              id={id}
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError(validateEmail(e.target.value));
              }}
              aria-describedby={d}
              invalid={invalid}
              placeholder="you@company.com"
            />
          )}
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={submitting}>
          Send reset link
        </Button>
      </form>
    </AuthLayout>
  );
}
