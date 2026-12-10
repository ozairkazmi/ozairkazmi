import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { OrbitLogo } from './OrbitLogo';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'Something interrupted your ORBIT session.';
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string };
        if (parsed.error) friendly = parsed.error;
      } catch {
        if (this.state.message) friendly = this.state.message;
      }

      return (
        <div className="min-h-screen bg-[#F8F7FB] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#EAE7EF] rounded-2xl p-8 text-center">
            <div className="flex justify-center mb-4">
              <OrbitLogo size={36} />
            </div>
            <div className="w-11 h-11 rounded-full bg-[#EEE8FC] text-[#7251C7] flex items-center justify-center mx-auto mb-4">
              <AlertTriangle size={20} />
            </div>
            <h1 className="font-display text-xl font-semibold text-[#17151D] mb-2">
              Unable to complete request
            </h1>
            <p className="text-sm text-[#777381] mb-6 leading-relaxed">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#7251C7] text-white text-sm font-medium hover:bg-[#5F41AF] transition-colors"
            >
              <RotateCcw size={16} />
              Reload ORBIT
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
