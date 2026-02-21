import React, { useEffect, useRef, useState } from 'react';

interface LiveTVVideoProps {
  streamUrl: string;
  channelName: string;
  isYouTube?: boolean;
  onBack?: () => void;
  onStreamReady?: () => void;
}

/**
 * Player de vídeo para LiveTV (Canais).
 * Apenas HTML5 <video> — sem HLS.js, sem ExoPlayer.
 * Funciona com streams compatíveis com video element (mp4, webm, m3u8 em Safari).
 */
const LiveTVVideo: React.FC<LiveTVVideoProps> = ({ streamUrl, isYouTube, onStreamReady }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamReadyFiredRef = useRef(false);
  const [muted, setMuted] = useState(true);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !streamUrl || isYouTube) return;

    streamReadyFiredRef.current = false;
    setMuted(true);
    setLoading(true);
    if (streamUrl.includes('supabase')) video.crossOrigin = 'anonymous';
    video.src = streamUrl;
    video.load();
    video.play().then(() => {
      setMuted(false);
      setLoading(false);
    }).catch((err) => {
      console.warn('[LiveTV] Erro playback:', err);
      setLoading(false);
    });

    return () => {
      video.pause();
      video.removeAttribute('src');
      video.load();
    };
  }, [streamUrl, isYouTube]);

  if (isYouTube) return null;

  const fireStreamReady = () => {
    if (streamReadyFiredRef.current) return;
    streamReadyFiredRef.current = true;
    onStreamReady?.();
  };

  return (
    <div className="absolute inset-0 w-full h-full bg-black flex items-center justify-center">
      {loading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 z-10">
          <div className="w-12 h-12 border-4 border-red-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-white/40 text-xs uppercase tracking-widest">Carregando...</p>
        </div>
      )}
      <video
        ref={videoRef}
        key={streamUrl}
        autoPlay
        playsInline
        muted={muted}
        preload="auto"
        controls={false}
        tabIndex={-1}
        className="absolute inset-0 w-full h-full object-cover"
        crossOrigin={streamUrl.includes('supabase') ? 'anonymous' : undefined}
        onLoadedData={() => {
          setLoading(false);
          fireStreamReady();
        }}
        onCanPlay={() => fireStreamReady()}
        onError={() => {
          console.warn('[LiveTV] Erro no stream:', streamUrl?.substring(0, 50));
          setLoading(false);
        }}
      />
    </div>
  );
};

export default LiveTVVideo;
