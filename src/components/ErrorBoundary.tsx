import {Component, type ErrorInfo, type ReactNode} from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught app error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message) as {error?: string; operationType?: string};
        if (parsed.error) {
          friendly = parsed.error.includes('Missing or insufficient permissions')
            ? `Access denied while performing a ${parsed.operationType || 'data'} action. Please verify your account permissions.`
            : parsed.error;
        }
      } catch {
        // Keep raw message when not JSON
      }

      return (
        <div className="min-h-screen bg-[#FAF9F7] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#1F1D1B]/10 rounded-none p-8 text-center">
            <h1 className="font-serif text-3xl font-medium text-[#1F1D1B]">
              Something interrupted the store
            </h1>
            <p className="mt-3 text-sm text-[#6B655E] leading-relaxed">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 px-6 py-3 rounded-none bg-[#7A232E] text-[#FAF9F7] text-[11px] font-medium uppercase tracking-[0.14em] hover:bg-[#5E1A23] transition-colors cursor-pointer"
            >
              Reload Store
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
