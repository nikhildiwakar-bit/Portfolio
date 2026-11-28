import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State {
  error: Error | null;
}

/** Catches render errors so one broken view never blanks the whole app. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Phase 2: forward to an error-reporting service.
    console.error('GUARDIAN UI error', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas p-6 text-center">
        <div className="max-w-md">
          <p className="text-base font-semibold text-fg">Something went wrong</p>
          <p className="mt-2 text-sm text-fg-muted">{this.state.error.message}</p>
          <button
            className="mt-5 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white"
            onClick={() => {
              this.setState({ error: null });
              window.location.hash = '#/app';
            }}
          >
            Back to dashboard
          </button>
        </div>
      </div>
    );
  }
}
