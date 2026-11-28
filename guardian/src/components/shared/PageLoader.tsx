import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export function PageLoader({ fullscreen }: { fullscreen?: boolean }) {
  return (
    <div className={cn('flex items-center justify-center', fullscreen ? 'min-h-screen' : 'min-h-[50vh]')} role="status" aria-label="Loading">
      <Loader2 className="h-5 w-5 animate-spin text-fg-subtle" aria-hidden />
    </div>
  );
}
