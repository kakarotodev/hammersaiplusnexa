import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State { error: Error | null }

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };
  static getDerivedStateFromError(error: Error): State { return { error }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error(error, info); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="grid min-h-screen place-items-center p-6">
        <div className="card max-w-lg p-8">
          <h1 className="text-xl font-bold text-white">Algo deu errado</h1>
          <p className="mt-2 text-sm text-slate-400">Recarregue a página. Se o erro continuar, envie esta mensagem ao suporte:</p>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-ink-950 p-3 text-xs text-red-300">{this.state.error.message}</pre>
          <button className="btn-primary mt-5" onClick={() => window.location.reload()}>Recarregar</button>
        </div>
      </div>
    );
  }
}
