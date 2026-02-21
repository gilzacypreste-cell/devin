import React from 'react';
import { VideoOff, Play, SkipForward, Wifi, WifiOff } from 'lucide-react';
import { formatTime } from './PlayerProgress';

interface ErrorOverlayProps {
  retryButtonRef: React.RefObject<HTMLButtonElement | null>;
  onRetry: () => void;
}

export const ConnectionErrorOverlay: React.FC<ErrorOverlayProps> = ({ retryButtonRef, onRetry }) => (
  <div className="absolute inset-0 flex items-center justify-center bg-black">
    <div className="z-10 text-center flex flex-col items-center gap-4">
      <VideoOff className="w-16 h-16 text-white/60" />
      <p className="text-2xl text-white font-black uppercase tracking-widest">Erro de Conexao</p>
      <button ref={retryButtonRef} onClick={onRetry} tabIndex={0}
        className="px-6 py-3 bg-red-600 hover:bg-red-500 text-white font-black rounded-xl transition-all focus:outline-none focus:ring-2 focus:ring-white/60">
        Tentar Novamente
      </button>
    </div>
  </div>
);

export const LoadingOverlay: React.FC = () => (
  <div className="absolute inset-0 flex items-center justify-center bg-black">
    <div className="w-12 h-12 border-4 border-red-600 border-t-transparent rounded-full animate-spin" />
    <p className="absolute mt-20 text-white/40 text-xs uppercase tracking-widest">Buscando stream...</p>
  </div>
);

interface TrailerFallbackProps { trailerKey: string; mediaTitle: string; }
export const TrailerFallbackOverlay: React.FC<TrailerFallbackProps> = ({ trailerKey, mediaTitle }) => (
  <div className="absolute inset-0 w-full h-full bg-black">
    <iframe
      src={`https://www.youtube.com/embed/${trailerKey}?autoplay=1&rel=0&modestbranding=1`}
      className="w-full h-full border-0"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
      title={`${mediaTitle} - Trailer`}
    />
    <div className="absolute top-20 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 z-20 pointer-events-none">
      <div className="bg-red-600/90 text-white text-[10px] uppercase tracking-[0.3em] font-bold px-4 py-1.5 rounded-full">
        Trailer Oficial
      </div>
    </div>
  </div>
);

interface UnavailableProps { backdrop?: string; }
export const UnavailableOverlay: React.FC<UnavailableProps> = ({ backdrop }) => (
  <div className="absolute inset-0 flex items-center justify-center bg-black">
    {backdrop && <img src={backdrop} alt="" className="absolute inset-0 w-full h-full object-cover opacity-30" />}
    <div className="z-10 text-center">
      <VideoOff className="w-16 h-16 text-white/50 mb-4 mx-auto" />
      <p className="text-xl text-white font-medium italic uppercase tracking-widest">Conteudo Temporariamente Indisponivel</p>
    </div>
  </div>
);

interface ResumeToastProps { savedProgress: number; }
export const ResumeToast: React.FC<ResumeToastProps> = ({ savedProgress }) => (
  <div className="absolute top-20 left-1/2 -translate-x-1/2 z-50">
    <div className="bg-white/10 rounded-2xl px-6 py-3 border border-white/20 shadow-2xl">
      <p className="text-sm text-white/90 flex items-center gap-2">
        <Play size={14} fill="white" className="text-green-400" />
        Continuando de <strong className="text-green-400">{formatTime(savedProgress)}</strong>
      </p>
    </div>
  </div>
);

interface BufferingProps { networkSpeed?: number; }
export const BufferingOverlay: React.FC<BufferingProps> = ({ networkSpeed }) => (
  <div className="absolute inset-0 flex items-center justify-center z-20 pointer-events-none">
    <div className="flex flex-col items-center gap-3">
      <div className="w-12 h-12 border-4 border-red-600 border-t-transparent rounded-full animate-spin" />
      {networkSpeed && networkSpeed > 0 && (
        <div className="bg-black/60 rounded-xl px-4 py-2 flex items-center gap-2">
          <Wifi className="w-3 h-3 text-white/40" />
          <span className="text-[10px] text-white/40 font-mono">{networkSpeed.toFixed(1)} Mbps</span>
        </div>
      )}
    </div>
  </div>
);

interface RetryInfoProps { attempt: number; max: number; }
export const RetryOverlay: React.FC<RetryInfoProps> = ({ attempt, max }) => (
  <div className="absolute top-20 right-8 z-50">
    <div className="bg-yellow-500/10 rounded-2xl px-5 py-3 border border-yellow-500/20 shadow-2xl">
      <p className="text-xs text-yellow-400/90 flex items-center gap-2 font-medium">
        <WifiOff size={14} /> Reconectando... ({attempt}/{max})
      </p>
    </div>
  </div>
);

interface NextEpisodeOverlayProps {
  nextEpisode: { title: string; season: number; episode: number };
  countdown: number;
  onPlayNow: () => void;
  onCancel: () => void;
}
export const NextEpisodeOverlay: React.FC<NextEpisodeOverlayProps> = ({ nextEpisode, countdown, onPlayNow, onCancel }) => (
  <div className="absolute bottom-28 right-8 z-50">
    <div className="bg-black/70 border border-white/10 rounded-3xl p-6 max-w-sm w-80 shadow-2xl">
      <p className="text-white/40 text-xs uppercase tracking-[0.3em] font-bold mb-2">Proximo Episodio</p>
      <h3 className="text-lg font-black text-white mb-0.5">
        S{String(nextEpisode.season).padStart(2, '0')}E{String(nextEpisode.episode).padStart(2, '0')}
      </h3>
      <p className="text-white/70 text-sm mb-4">{nextEpisode.title}</p>
      <div className="flex items-center gap-4 mb-4">
        <div className="relative w-12 h-12">
          <svg className="w-12 h-12 -rotate-90" viewBox="0 0 48 48">
            <circle cx="24" cy="24" r="20" fill="none" stroke="white" strokeOpacity="0.1" strokeWidth="3" />
            <circle cx="24" cy="24" r="20" fill="none" stroke="#E50914" strokeWidth="3"
              strokeDasharray={`${(countdown / 15) * 125.7} 125.7`} strokeLinecap="round" className="transition-all duration-1000 ease-linear" />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-sm font-black text-white">{countdown}</span>
        </div>
        <p className="text-white/50 text-xs">Reproduzindo em {countdown}s...</p>
      </div>
      <div className="flex gap-2">
        <button onClick={onPlayNow} tabIndex={0}
          className="flex-1 py-2.5 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl flex items-center justify-center gap-2 transition-colors focus:outline-none focus:ring-2 focus:ring-white/50 text-sm">
          <SkipForward size={16} /> Reproduzir Agora
        </button>
        <button onClick={onCancel} tabIndex={0}
          className="px-6 py-3 bg-white/10 hover:bg-white/20 text-white/70 font-bold rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-[#E50914]">
          Cancelar
        </button>
      </div>
    </div>
  </div>
);
