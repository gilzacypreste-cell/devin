import React, { useEffect, useRef } from 'react';
import { isNativePlatform, playNative } from '@/services/nativePlayerService';

interface LiveTVVideoProps {
  streamUrl: string;
  channelName: string;
  isYouTube?: boolean;
  onBack?: () => void;
}

/**
 * Player de vídeo para LiveTV.
 * - No Capacitor (Fire Stick/TV Box): usa ExoPlayer nativo (fullscreen).
 * - No browser: usa <video> nativo.
 */
const LiveTVVideo: React.FC<LiveTVVideoProps> = ({ streamUrl, channelName, isYouTube, onBack }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const nativeLaunchedRef = useRef<string | null>(null);

  // ExoPlayer nativo para Capacitor
  useEffect(() => {
    if (!streamUrl || isYouTube) return;
    if (!isNativePlatform()) return;
    // Evitar relançar para a mesma URL
    if (nativeLaunchedRef.current === streamUrl) return;
    nativeLaunchedRef.current = streamUrl;

    console.log('[LiveTV] Abrindo ExoPlayer nativo (live):', streamUrl.substring(0, 80));
    playNative(streamUrl, channelName, 0, true).then(() => {
      console.log('[LiveTV] ExoPlayer fechou');
      // Resetar para permitir reabrir se o mesmo canal for selecionado novamente
      nativeLaunchedRef.current = null;
    });
  }, [streamUrl, channelName, isYouTube]);

  // Fallback: <video> nativo para browser
  useEffect(() => {
    if (isNativePlatform()) return;
    const video = videoRef.current;
    if (!video || !streamUrl || isYouTube) return;

    console.log('[LiveTV] Stream nativo (browser):', streamUrl.substring(0, 80));
    video.src = streamUrl;
    if (streamUrl.includes('supabase')) video.crossOrigin = 'anonymous';
    video.load();
    video.play().catch((err) => {
      console.warn('[LiveTV] Erro playback:', err);
    });

    return () => {
      video.pause();
      video.removeAttribute('src');
      video.load();
    };
  }, [streamUrl, isYouTube]);

  if (isYouTube) return null;

  // No Capacitor, o ExoPlayer roda nativo — não precisamos do <video>
  if (isNativePlatform()) {
    return (
      <div className="w-full h-full bg-black flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 border-4 border-red-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-white/40 text-xs uppercase tracking-widest">Abrindo player...</p>
        </div>
      </div>
    );
  }

  return (
    <video
      ref={videoRef}
      key={streamUrl}
      autoPlay
      playsInline
      muted={false}
      controls={false}
      className="w-full h-full object-cover"
      onError={() => {
        console.warn('[LiveTV] Erro no stream:', streamUrl?.substring(0, 50));
      }}
    />
  );
};

export default LiveTVVideo;
