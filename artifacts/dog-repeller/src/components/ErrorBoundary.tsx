import React from 'react';
import { ShieldAlert, RefreshCw } from 'lucide-react';

interface State { hasError: boolean; }

/**
 * Top-level error boundary — catches any unhandled render error and shows
 * a friendly recovery screen instead of a blank page.
 */
export class ErrorBoundary extends React.Component<React.PropsWithChildren, State> {
  constructor(props: React.PropsWithChildren) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-[100dvh] w-full bg-[#050505] flex items-center justify-center px-6">
        <div className="max-w-[320px] w-full flex flex-col items-center gap-5 text-center">
          <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center">
            <ShieldAlert className="w-7 h-7 text-primary" strokeWidth={1.5} />
          </div>
          <div>
            <h2 className="text-lg font-black uppercase tracking-tighter text-foreground mb-1">
              Something went wrong
            </h2>
            <p className="text-xs text-muted-foreground font-medium leading-relaxed">
              The app ran into an unexpected error. Tap below to reload.
            </p>
          </div>
          <button
            onClick={() => window.location.reload()}
            className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-primary text-primary-foreground text-sm font-black uppercase tracking-widest active:scale-95 transition-transform shadow-[0_0_16px_rgba(255,183,3,0.25)]"
          >
            <RefreshCw className="w-4 h-4" />
            Reload app
          </button>
        </div>
      </div>
    );
  }
}
