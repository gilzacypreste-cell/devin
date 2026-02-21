import React, { useCallback } from 'react';

interface PlayerProgressProps {
  currentTime: number;
  duration: number;
  showControls: boolean;
  activeUrl: string | null;
  streamError: boolean;
  videoRef: React.RefObject<HTMLVideoElement | null>;
}

function formatTime(s: number): string {
  if (!isFinite(s) || s < 0) return '0:00';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  return `${m}:${String(sec).padStart(2, '0')}`;
}

const PlayerProgress: React.FC<PlayerProgressProps> = ({
  currentTime, duration, showControls, activeUrl, streamError, videoRef,
}) => {
  const progressPct = duration > 0 ? (currentTime / duration) * 100 : 0;

  const handleSeek = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!videoRef.current || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const pct = x / rect.width;
    videoRef.current.currentTime = pct * duration;
  }, [duration, videoRef]);

  if (!activeUrl || activeUrl.includes('youtube') || streamError) return null;

  return (
    <div className={`px-8 md:px-12 mb-2 transition-opacity duration-700 ${showControls ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
      <div className="relative h-2 bg-white/10 rounded-full cursor-pointer group hover:h-3 transition-all" onClick={handleSeek}>
        <div className="absolute inset-y-0 left-0 bg-red-600 rounded-full transition-all" style={{ width: `${progressPct}%` }} />
        <div className="absolute top-1/2 -translate-y-1/2 w-4 h-4 bg-red-600 rounded-full shadow-lg opacity-0 group-hover:opacity-100 transition-opacity" style={{ left: `calc(${progressPct}% - 8px)` }} />
      </div>
      <div className="flex justify-between mt-1.5 text-[11px] text-white/40 font-mono">
        <span>{formatTime(currentTime)}</span>
        <span>-{formatTime(Math.max(0, duration - currentTime))}</span>
      </div>
    </div>
  );
};

export default React.memo(PlayerProgress);
export { formatTime };
