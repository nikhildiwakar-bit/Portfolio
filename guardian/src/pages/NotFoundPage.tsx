import { Compass } from 'lucide-react';
import { ButtonLink } from '@/components/ui/Button';

export default function NotFoundPage({ inApp }: { inApp?: boolean }) {
  return (
    <div className={inApp ? 'flex min-h-[60vh] items-center justify-center' : 'flex min-h-screen items-center justify-center bg-canvas p-6'}>
      <div className="text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-line bg-surface text-fg-subtle">
          <Compass className="h-5 w-5" aria-hidden />
        </div>
        <p className="font-mono text-xs text-fg-subtle">404</p>
        <h1 className="mt-1 text-xl font-semibold text-fg">Page not found</h1>
        <p className="mt-2 text-sm text-fg-muted">The page you are looking for doesn’t exist or has moved.</p>
        <div className="mt-6 flex justify-center gap-2">
          <ButtonLink to={inApp ? '/app' : '/'}>{inApp ? 'Go to dashboard' : 'Go home'}</ButtonLink>
        </div>
      </div>
    </div>
  );
}
