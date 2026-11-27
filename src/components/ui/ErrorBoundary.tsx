import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from './Button';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('VoiceHire UI ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="max-w-lg mx-auto my-12 p-6 rounded-xl bg-white border border-surface-300 text-center space-y-4">
          <div className="w-12 h-12 rounded-lg bg-accent-red-light text-accent-red flex items-center justify-center mx-auto">
            <AlertTriangle size={24} aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-xl font-semibold text-ink-900">
              Something went wrong
            </h2>
            <p className="text-sm text-ink-500">
              {this.state.message}
            </p>
          </div>
          <div className="flex justify-center gap-3">
            <Button
              variant="outline"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.href = '/';
              }}
            >
              Go Home
            </Button>
            <Button onClick={() => window.location.reload()}>
              <RotateCcw size={15} className="mr-1.5" aria-hidden="true" />
              Reload Page
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
