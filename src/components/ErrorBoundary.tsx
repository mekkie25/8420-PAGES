import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Something unexpected happened.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    try {
      fetch('/api/telemetry/crash', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          severity: 'crash',
          message: error?.message || 'React ErrorBoundary crash',
          stack: [error?.stack, info?.componentStack].filter(Boolean).join('\n').slice(0, 1500),
          path: typeof window !== 'undefined' ? window.location.pathname : '/',
        }),
      }).catch(() => {});
    } catch {
      // Ignore telemetry reporting failures
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F9F9F7] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white rounded-2xl border border-[#E5E3DC] p-6 space-y-4">
            <h1 className="font-display text-xl font-bold text-[#181A1B]">
              Something went wrong on 8420 Pages
            </h1>
            <p className="text-sm text-[#42464A] break-words">
              Please refresh the page to continue. Details: {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1B5E3F] text-white text-sm font-semibold cursor-pointer"
            >
              Reload 8420 Pages
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
