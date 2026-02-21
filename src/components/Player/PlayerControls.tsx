import React from 'react';
import { Rewind, Pause, Play, FastForward, Volume2, VolumeX, Maximize, SkipForward } from 'lucide-react';

interface PlayerControlsProps {
  isPlaying: boolean;
  isMuted: boolean;
  volume: number;
  showControls: boolean;
  mediaTitle: string;
  mediaYear?: string | number;
  mediaType: string;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  onClose: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onVolumeChange: (v: number) => void;
  nextEpisode?: { title: string; season: number; episode: number } | null;
  onPlayNext?: () => void;
  children?: React.ReactNode;
}

const PlayerControls: React.FC<PlayerControlsProps> = ({
  isPlaying, isMuted, volume, showControls, mediaTitle, mediaYear, mediaType,
  videoRef, onClose, onToggleMute, onToggleFullscreen, onVolumeChange,
  nextEpisode, onPlayNext, children,
}) => {
  const seek = (delta: number) => {
    if (videoRef.current) videoRef.current.currentTime += delta;
  };

  const togglePlay = () => {
    if (videoRef.current) {
      videoRef.current.paused ? videoRef.current.play() : videoRef.current.pause();
    }
  };

  return (
    <>
      {/* CENTER CONTROLS */}
      {showControls && (
        <div className="absolute inset-0 flex items-center justify-center z-10 pointer-events-none">
          <div className="flex gap-8 md:gap-16 items-center pointer-events-auto">
            <button onClick={() => seek(-10)} tabIndex={0}
              className="w-16 h-16 md:w-24 md:h-24 rounded-full glass border border-white/10 flex items-center justify-center hover:bg-white/10 transition-all focus:outline-none focus:ring-2 focus:ring-[#E50914]">
              <Rewind className="w-6 h-6" />
            </button>
            <button onClick={togglePlay} tabIndex={0}
              className="w-24 h-24 md:w-36 md:h-36 rounded-full glass border border-white/30 flex items-center justify-center hover:scale-110 active:scale-95 transition-all bg-white/5 focus:outline-none focus:ring-4 focus:ring-[#E50914]">
              {isPlaying ? <Pause className="w-10 h-10 text-red-600" /> : <Play className="w-10 h-10 text-red-600 ml-1" fill="currentColor" />}
            </button>
            <button onClick={() => seek(10)} tabIndex={0}
              className="w-16 h-16 md:w-24 md:h-24 rounded-full glass border border-white/10 flex items-center justify-center hover:bg-white/10 transition-all focus:outline-none focus:ring-2 focus:ring-[#E50914]">
              <FastForward className="w-6 h-6" />
            </button>
          </div>
        </div>
      )}

      {/* BOTTOM BAR */}
      <div className={`absolute bottom-0 inset-x-0 transition-all duration-700 z-10 ${showControls ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8 pointer-events-none'}`}>
        {children}
        <div className="px-8 md:px-12 pb-8 md:pb-12">
          <div className="glass p-4 md:p-6 rounded-4xl md:rounded-5xl border border-white/10 pointer-events-auto flex justify-between items-center shadow-2xl">
            <div className="flex gap-4 md:gap-8 items-center">
              <button onClick={onToggleMute} tabIndex={0}
                className="text-white/40 hover:text-red-500 transition-colors focus:outline-none focus:text-red-500 rounded-lg">
                {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              </button>
              <div className="hidden md:flex items-center w-24">
                <input type="range" min="0" max="1" step="0.05" value={isMuted ? 0 : volume}
                  onChange={(e) => onVolumeChange(parseFloat(e.target.value))} aria-label="Volume"
                  className="w-full h-1 bg-white/20 rounded-full appearance-none cursor-pointer accent-red-600" />
              </div>
            </div>

            <span className="text-white/30 text-xs font-bold uppercase tracking-widest hidden md:block">{mediaTitle}</span>

            <div className="flex gap-4 items-center">
              {nextEpisode && onPlayNext && (
                <button onClick={onPlayNext} tabIndex={0}
                  className="text-white/40 hover:text-red-500 transition-colors flex items-center gap-2 focus:outline-none focus:text-red-500 rounded-lg">
                  <SkipForward className="w-5 h-5" />
                  <span className="text-xs hidden md:inline">Proximo</span>
                </button>
              )}
              <button onClick={onToggleFullscreen} tabIndex={0}
                className="text-white/40 hover:text-red-500 transition-colors focus:outline-none focus:text-red-500 rounded-lg">
                <Maximize className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default React.memo(PlayerControls);
