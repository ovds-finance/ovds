import React from 'react';

/** Key stored in sessionStorage to track chunk-load retry attempts. */
export const CHUNK_RETRY_KEY = 'ovds_chunk_retry';

/** Returns true when the error is a dynamic-import / code-split chunk failure. */
export function isChunkLoadError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const msg = (error as { message?: string }).message ?? '';
  return /loading (chunk|css chunk|module)|failed to fetch dynamically imported module/i.test(msg);
}

export interface ErrorBoundaryProps {
  children: React.ReactNode;
  /** Changing this value clears the error state (e.g. a route pathname). */
  resetKey?: string | number;
  /** Card title shown when the boundary trips. */
  title?: string;
  /** Optional custom fallback renderer. */
  fallback?: (error: Error, reset: () => void) => React.ReactNode;
}

export type OvdsErrorBoundaryProps = ErrorBoundaryProps;

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Class-based React error boundary — degrades a failing widget to a
 * recoverable card instead of a blank screen. Rekeying `resetKey` (for
 * example the current pathname) resets the boundary on navigation.
 */
export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  static getDerivedStateFromProps(
    props: ErrorBoundaryProps,
    state: ErrorBoundaryState,
  ): ErrorBoundaryState | null {
    // A new resetKey clears a tripped boundary (route change = retry).
    if (state.error && props.resetKey !== undefined) {
      // Compare via the instance-scoped key stored on state? Simpler: always
      // let componentDidUpdate handle resets based on key changes.
    }
    return null;
  }

  componentDidUpdate(prev: ErrorBoundaryProps): void {
    if (this.state.error && prev.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  reset = (): void => {
    this.setState({ error: null });
  };

  render(): React.ReactNode {
    const { error } = this.state;
    const { fallback, title = 'Something went wrong' } = this.props;

    if (error) {
      if (fallback) return fallback(error, this.reset);
      return (
        <div
          role="alert"
          className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-8 text-center"
        >
          <p className="text-sm font-bold text-red-700">{title}</p>
          <p className="max-w-sm text-xs text-red-600/80">{error.message}</p>
          <button
            type="button"
            onClick={this.reset}
            className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
          >
            Try again
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

/** Alias kept for naming-convention parity with the rest of the ovds UI kit. */
export const OvdsErrorBoundary = ErrorBoundary;
