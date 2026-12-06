import React from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected rendering issue occurred.',
    };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-clinic-canvas p-6 text-clinic-ink">
          <div className="w-full max-w-lg rounded-3xl border border-hairline bg-white p-8 shadow-atelier-lg">
            <div className="mb-5 flex items-center gap-3 text-clinic-terracotta">
              <ShieldAlert className="h-6 w-6" />
              <span className="text-xs font-semibold uppercase tracking-wider">
                Clinic Interface Recovery
              </span>
            </div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-clinic-ink">
              Something stepped out of alignment.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-clinic-slate">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-clinic-teal px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-clinic-teal-hover"
            >
              <RefreshCw className="h-4 w-4" />
              Reload Royal Care Portal
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
