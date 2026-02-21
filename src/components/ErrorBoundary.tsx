import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode | ((error: Error) => ReactNode);
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

/**
 * Error Boundary — captura erros de renderização e exibe fallback.
 * Evita tela branca em caso de crash.
 */
export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.props.onError?.(error, errorInfo);
  }

  render() {
    if (this.state.hasError && this.state.error) {
      if (this.props.fallback) {
        return typeof this.props.fallback === 'function'
          ? this.props.fallback(this.state.error)
          : this.props.fallback;
      }
      const errMsg = this.state.error?.message || '';
      const isConfigError = /Supabase|variáveis de ambiente|VITE_SUPABASE/i.test(errMsg);
      const isCapacitor = typeof (window as any).Capacitor !== 'undefined' || /capacitor:\/\//.test(window.location.origin);
      return (
        <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#0B0B0F] p-8 text-white">
          <img src="/logored.png" alt="Redflix" className="h-12 w-auto mb-6 opacity-80" />
          <h2 className="text-xl font-bold mb-2">Algo deu errado</h2>
          <p className="text-white/60 text-sm text-center max-w-md mb-4">
            {isConfigError
              ? 'Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no arquivo .env e faça o build novamente.'
              : isCapacitor
                ? 'Verifique sua conexão com a internet e tente novamente. O app funciona em TV Box e celular Android.'
                : 'Ocorreu um erro inesperado. Tente recarregar a página.'}
          </p>
          {errMsg && !isConfigError && (
            <p className="text-white/50 text-xs font-mono max-w-lg mb-4 px-4 py-2 bg-black/30 rounded break-all text-center">
              {errMsg}
            </p>
          )}
          <button
            onClick={() => window.location.reload()}
            className="px-6 py-3 rounded-xl font-bold bg-[#E50914] hover:bg-[#c40812] transition-colors"
          >
            Recarregar
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
