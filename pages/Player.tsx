
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Media, CastMember } from '../types';
import { VideoOff, X, Rewind, Pause, Play, FastForward, Volume2, VolumeX, Maximize, SkipForward, Wifi, WifiOff, ArrowLeft, Users } from 'lucide-react';
import { getTrailer, fetchSeriesCredits, getLogo, getImageUrl } from '../services/tmdb';
import { userService } from '../services/userService';
import { getStreamUrl } from '../services/streamService';
import { useSpatialNav } from '../hooks/useSpatialNavigation';
import SubtitleManager, { SubtitleOverlay, useSubtitles } from '../components/VideoPlayer/SubtitleManager';
import { getBufferPreloadManager } from '../services/bufferPreloadService';

interface PlayerProps {
  media: Media;
  onClose: () => void;
  nextEpisode?: {
    title: string;
    season: number;
    episode: number;
    stream_url?: string;
  } | null;
  onPlayNext?: () => void;
}

const Player: React.FC<PlayerProps> = ({ media, onClose, nextEpisode, onPlayNext }) => {
  // Disable SpatialNav — Player has own arrow key handlers (seek, volume)
  const { setEnabled } = useSpatialNav();
  useEffect(() => {
    setEnabled(false);
    return () => setEnabled(true);
  }, [setEnabled]);


  // ═══ VINHETA / INTRO ═══
  const [showIntro, setShowIntro] = useState(true);
  const introVideoRef = useRef<HTMLVideoElement | null>(null);

  // ═══ ESTADOS ═══
  const [showControls, setShowControls] = useState(true);
  const [fallbackTrailer, setFallbackTrailer] = useState<string | null>(null);
  const [loadingFallback, setLoadingFallback] = useState(false);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true); // true inicial para autoplay funcionar
  const [savedProgress, setSavedProgress] = useState<number>(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [showResumeToast, setShowResumeToast] = useState(false);
  const [showNextEpisode, setShowNextEpisode] = useState(false);
  const [nextEpisodeCountdown, setNextEpisodeCountdown] = useState(10);
  const [hasReachedEnd, setHasReachedEnd] = useState(false);
  const [volume, setVolume] = useState(1);
  const [streamError, setStreamError] = useState(false);
  const [connectionError, setConnectionError] = useState(false);
  const [retryToken, setRetryToken] = useState(0);
  const [alternativeUrl, setAlternativeUrl] = useState<string | null>(null);
  const [cast, setCast] = useState<CastMember[]>([]);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const triedAlternative = useRef(false);
  const mp4RetryCountRef = useRef(0);
  const MP4_MAX_RETRIES = 3;

  // ═══ HLS QUALITY & STATS ═══
  const [isStreamBuffering, setIsStreamBuffering] = useState(false);
  const [showSubtitleMenu, setShowSubtitleMenu] = useState(false);
  const [showCastOverlay, setShowCastOverlay] = useState(false);


  // ═══ REFS ═══
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const retryButtonRef = useRef<HTMLButtonElement | null>(null);
  const progressIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const controlsTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextEpTimeoutRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const retryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasAppliedResume = useRef(false);
  const preloadTriggeredRef = useRef(false);

  const tmdbId = media.tmdb_id || media.id;

  // ═══ LEGENDAS ═══
  const {
    tracks: subtitleTracks,
    activeTrackId: activeSubtitleId,
    currentCue,
    style: subtitleStyle,
    loadFromFile: loadSubtitleFile,
    removeTrack: removeSubtitleTrack,
    selectTrack: selectSubtitle,
    updateStyle: updateSubtitleStyle,
    resetStyle: resetSubtitleStyle,
  } = useSubtitles({ videoRef });

  // ═══════════════════════════════════════════════════════
  // 1. RESTORE — Buscar progresso salvo ao montar
  // ═══════════════════════════════════════════════════════
  useEffect(() => {
    if (tmdbId) {
      userService.getProgress(tmdbId).then(seconds => {
        if (seconds > 10) {
          setSavedProgress(seconds);
          console.log(`[Player] ▶ Progresso salvo: ${formatTime(seconds)}`);
        }
      }).catch(() => { });
    }
  }, [tmdbId]);

  // ═══════════════════════════════════════════════════════
  // 2. AUTO-SAVE — Heartbeat a cada 30s (TV Box otimizado)
  // ═══════════════════════════════════════════════════════
  useEffect(() => {
    if (!media.stream_url || !tmdbId) return;

    progressIntervalRef.current = setInterval(() => {
      if (videoRef.current && !videoRef.current.paused) {
        const ct = videoRef.current.currentTime;
        const dur = videoRef.current.duration;
        const percentage = dur > 0 ? ct / dur : 0;

        // ⚡ FILTRO: Não salvar se < 10s ou > 95%
        if (ct > 10 && percentage < 0.95) {
          userService.saveProgress(
            tmdbId, media.type, ct,
            isFinite(dur) ? dur : undefined
          ).catch(() => { });
        }

        // Se chegou a 95%, marcar como concluído (limpa progresso)
        if (percentage >= 0.95 && !hasReachedEnd) {
          setHasReachedEnd(true);
          userService.saveProgress(
            tmdbId, media.type, 0,
            isFinite(dur) ? dur : undefined
          ).catch(() => { });
          console.log('[Player] ✓ Conteúdo concluído (>95%)');
        }
      }
    }, 30000);

    return () => {
      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
      // Salvar progresso final ao desmontar
      if (videoRef.current && tmdbId) {
        const ft = videoRef.current.currentTime;
        const dur = videoRef.current.duration;
        const pct = dur > 0 ? ft / dur : 0;
        if (ft > 10 && pct < 0.95) {
          userService.saveProgress(tmdbId, media.type, ft, isFinite(dur) ? dur : undefined);
        }
      }
    };
  }, [media.stream_url, tmdbId, media.type, hasReachedEnd]);

  // ═══════════════════════════════════════════════════════
  // 3. PREROLL TRAILER — Busca trailer para exibir ANTES do filme
  // ═══════════════════════════════════════════════════════


  // ═══════════════════════════════════════════════════════
  // 4. FALLBACK — Buscar trailer se não tem stream_url OU se URL falhou
  // ═══════════════════════════════════════════════════════
  const mediaStreamUrl = media.stream_url;
  const mediaTmdbId = media.tmdb_id;
  const mediaType = media.type;
  const mediaTitle = media.title;

  useEffect(() => {
    const hasWorkingStream = (mediaStreamUrl || alternativeUrl) && !streamError;
    const needsFallback = !hasWorkingStream && mediaTmdbId && mediaTmdbId > 0;
    if (needsFallback && !fallbackTrailer) {
      setLoadingFallback(true);
      getTrailer(mediaTmdbId, mediaType)
        .then(key => setFallbackTrailer(key || null))
        .catch(() => setFallbackTrailer(null))
        .finally(() => setLoadingFallback(false));
    }
  }, [mediaStreamUrl, mediaTmdbId, mediaType, streamError, alternativeUrl, fallbackTrailer]);

  // Se o `stream_url` for do YouTube, não usar o YouTube como fonte principal.
  // Tentar buscar uma URL real no Supabase (via `getStreamUrl`). Se não achar,
  // marcar erro para que o fallback (trailer) seja usado.
  const youtubeCheckRef = useRef(false);
  useEffect(() => {
    const url = mediaStreamUrl;
    const isYouTube = !!url && (url.includes('youtube') || url.includes('youtu.be'));
    if (!isYouTube || youtubeCheckRef.current) return;
    youtubeCheckRef.current = true;
    // reset state
    setAlternativeUrl(null);
    setStreamError(false);
    setLoadingFallback(true);
    (async () => {
      try {
        const alt = await getStreamUrl(mediaTitle, mediaType, mediaTmdbId);
        if (alt && !alt.includes('youtube')) {
          console.log('[Player] Substituindo YouTube por URL real encontrada:', alt);
          setAlternativeUrl(alt);
          setStreamError(false);
        } else {
          console.log('[Player] Nenhuma URL real encontrada para substituir YouTube — usando trailer fallback');
          setStreamError(true);
          setIsPlaying(false);
        }
      } catch (e) {
        console.warn('[Player] Erro ao buscar URL alternativa para YouTube:', e);
        setStreamError(true);
        setIsPlaying(false);
      } finally {
        setLoadingFallback(false);
      }
    })();
  }, [mediaStreamUrl, mediaTitle, mediaType, mediaTmdbId]);

  // ═══════════════════════════════════════════════════════
  // FETCH DETAILS — Cast & Logo (se não vier na prop media)
  // ═══════════════════════════════════════════════════════
  useEffect(() => {
    // Garantir ID numérico para chamadas TMDB
    const numericId = typeof media.tmdb_id === 'number'
      ? media.tmdb_id
      : Number(String(media.id).match(/\d+/)?.[0] || 0);

    if (!numericId) return;

    // Buscar Elenco
    fetchSeriesCredits(numericId, media.type)
      .then(credits => {
        if (credits?.cast) setCast(credits.cast.slice(0, 10)); // Top 10 atores
      })
      .catch(() => { });

    // Buscar Logo (apenas se não tiver)
    if (!logoUrl) {
      getLogo(numericId, media.type)
        .then(url => { if (url) setLogoUrl(url); })
        .catch(() => { });
    }
  }, [media.tmdb_id, media.id, media.type]);

  const isVideoStream = useCallback((url?: string | null) => {
    if (!url) return false;
    // Verifica extensões conhecidas
    if (/\.(m3u8|mp4|m4v|webm|ogg|avi|mov|wmv|flv|mkv)(\?|$)/i.test(url)) {
      return true;
    }
    // Verifica se é uma URL de stream comum (sem extensão mas com parâmetros de stream)
    if (/\/stream|\/video|\/play|\/media|\/content/i.test(url)) {
      return true;
    }
    // Verifica se é uma URL HTTP/HTTPS sem extensão (possível stream direto)
    if (/^https?:\/\/[^\/]+\//i.test(url) && !/\.[a-z]{2,4}(\?|$)/i.test(url.split('?')[0])) {
      return true;
    }
    return false;
  }, []);

  // Handler para erro de carregamento de vídeo — retry automático (3x) + URL alternativa
  const handleVideoError = useCallback(async () => {
    const failedUrl = alternativeUrl || media.stream_url;
    console.warn(`[Player] ✗ Stream falhou: ${failedUrl?.substring(0, 60)}...`);

    // ── RETRY AUTOMÁTICO (MP4/direto): até 3 tentativas com backoff ──
    if (mp4RetryCountRef.current < MP4_MAX_RETRIES) {
      if (retryTimeoutRef.current) clearTimeout(retryTimeoutRef.current);
      mp4RetryCountRef.current++;
      const attempt = mp4RetryCountRef.current;
      const delay = 1500 * attempt; // 1.5s, 3s, 4.5s
      console.log(`[Player] 🔄 Retry MP4 ${attempt}/${MP4_MAX_RETRIES} em ${delay}ms...`);

      retryTimeoutRef.current = setTimeout(() => {
        retryTimeoutRef.current = null;
        const v = videoRef.current;
        if (v && failedUrl) {
          v.src = failedUrl;
          v.load();
          v.play().then(() => {
            v.muted = false;
            v.volume = 1;
            setIsMuted(false);
            setVolume(1);
          }).catch(() => { });
        }
      }, delay);
      return;
    }
    // Limpar indicador de retry

    mp4RetryCountRef.current = 0;

    // Se ainda não tentou buscar URL alternativa no Supabase, tentar agora
    if (!triedAlternative.current && media.title) {
      triedAlternative.current = true;
      console.log(`[Player] Buscando URL alternativa no Supabase para "${media.title}"...`);
      try {
        const altUrl = await getStreamUrl(media.title, media.type, media.tmdb_id);
        if (altUrl && altUrl !== media.stream_url && altUrl !== alternativeUrl) {
          console.log(`[Player] ✓ URL alternativa encontrada: ${altUrl.substring(0, 60)}...`);
          setAlternativeUrl(altUrl);
          setStreamError(false);
          setConnectionError(false);
          mp4RetryCountRef.current = 0; // Resetar retry count para nova URL
          return;
        }
      } catch { /* ignore */ }
    }

    // Sem alternativa — fallback para trailer
    console.warn('[Player] Sem URL alternativa — ativando fallback trailer');
    setStreamError(true);
    setConnectionError(isVideoStream(failedUrl));
    setIsPlaying(false);
  }, [media.stream_url, media.title, media.type, media.tmdb_id, alternativeUrl, isVideoStream]);

  useEffect(() => {
    if (connectionError) {
      setTimeout(() => {
        retryButtonRef.current?.focus();
      }, 0);
    }
  }, [connectionError]);

  // ═══════════════════════════════════════════════════════
  // VINHETA — Pular com Enter/Espaço, encerra automaticamente ao fim
  // ═══════════════════════════════════════════════════════
  const skipIntro = useCallback(() => {
    setShowIntro(false);
    try { sessionStorage.setItem('redx_intro_shown', '1'); } catch { }
    if (introVideoRef.current) {
      introVideoRef.current.pause();
      introVideoRef.current.src = '';
    }
  }, []);

  useEffect(() => {
    if (!showIntro) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault();
        skipIntro();
      }
    };
    window.addEventListener('keydown', handler);

    // Timeout de seguranca: se a vinheta nao terminar em 8s, pular automaticamente
    const safetyTimeout = setTimeout(() => {
      console.warn('[Player] Vinheta safety timeout - skipping intro');
      skipIntro();
    }, 8000);

    return () => {
      window.removeEventListener('keydown', handler);
      clearTimeout(safetyTimeout);
    };
  }, [showIntro, skipIntro]);

  // ═══════════════════════════════════════════════════════
  // 4. CONTROLES — Auto-hide após 4 segundos (mouse + teclado)
  // ═══════════════════════════════════════════════════════
  const resetControls = useCallback(() => {
    setShowControls(true);
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    controlsTimeoutRef.current = setTimeout(() => setShowControls(false), 4000);
  }, []);

  useEffect(() => {
    const handleMouseMove = () => resetControls();
    const handleKeyActivity = () => resetControls();
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('keydown', handleKeyActivity);
    resetControls();
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('keydown', handleKeyActivity);
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    };
  }, [resetControls]);

  // Focar primeiro controle quando controles ficam visíveis (D-pad / TV Box)
  useEffect(() => {
    if (!showControls) return;
    const t = setTimeout(() => {
      const first = containerRef.current?.querySelector<HTMLElement>('[data-player-control]');
      const active = document.activeElement as HTMLElement;
      if (first && !active?.hasAttribute?.('data-player-control')) {
        first.focus();
      }
    }, 100);
    return () => clearTimeout(t);
  }, [showControls]);





  useEffect(() => {
    return () => {
      if (nextEpTimeoutRef.current) clearInterval(nextEpTimeoutRef.current);
      if (retryTimeoutRef.current) clearTimeout(retryTimeoutRef.current);
    };
  }, []);

  const cancelNextEpisode = useCallback(() => {
    if (nextEpTimeoutRef.current) clearInterval(nextEpTimeoutRef.current);
    setShowNextEpisode(false);
  }, []);

  // ═══════════════════════════════════════════════════════
  // HANDLERS
  // ═══════════════════════════════════════════════════════
  const handleClose = useCallback(() => {
    if (videoRef.current && tmdbId) {
      const ft = videoRef.current.currentTime;
      const dur = videoRef.current.duration;
      const pct = dur > 0 ? ft / dur : 0;
      if (ft > 10 && pct < 0.95) {
        userService.saveProgress(tmdbId, media.type, ft, isFinite(dur) ? dur : undefined);
      }
    }
    // Parar vídeo
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.removeAttribute('src');
      videoRef.current.load();
    }
    // Cancelar preloads e retry pendente
    if (retryTimeoutRef.current) clearTimeout(retryTimeoutRef.current);
    retryTimeoutRef.current = null;
    try { getBufferPreloadManager().cancelAll(); } catch { }

    setShowSubtitleMenu(false);
    onClose();
  }, [media, tmdbId]);

  const toggleFullscreen = useCallback(() => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch(() => { });
    } else {
      document.exitFullscreen();
    }
  }, []);

  const toggleMute = useCallback(() => {
    if (videoRef.current) {
      videoRef.current.muted = !videoRef.current.muted;
      setIsMuted(videoRef.current.muted);
    }
  }, []);

  const adjustVolume = useCallback((delta: number) => {
    if (videoRef.current) {
      const newVol = Math.max(0, Math.min(1, videoRef.current.volume + delta));
      videoRef.current.volume = newVol;
      setVolume(newVol);
      setIsMuted(newVol === 0);
    }
  }, []);

  // ═══════════════════════════════════════════════════════
  // 6. NEXT EPISODE — Preload proativo (opcional, sem overlay)
  // ═══════════════════════════════════════════════════════
  const proactiveTriggeredRef = useRef(false);

  useEffect(() => {
    if (!media.stream_url || media.type !== 'series' || !nextEpisode?.stream_url) return;
    if (duration <= 0 || currentTime <= 0) return;
    const remaining = duration - currentTime;
    if (remaining <= 15 && remaining > 0 && !proactiveTriggeredRef.current) {
      proactiveTriggeredRef.current = true;
      if (/\.m3u8(\?|$)/i.test(nextEpisode.stream_url)) {
        const contentId = `next-${nextEpisode.season}x${nextEpisode.episode}`;
        getBufferPreloadManager().preloadNextEpisode(nextEpisode.stream_url, contentId).catch(() => { });
      }
    }
  }, [currentTime, duration, nextEpisode, media.type, media.stream_url]);

  const handleVideoEnded = useCallback(() => {
    setIsPlaying(false);

    // Serie com proximo episodio: reproduzir automaticamente
    if (media.type === 'series' && nextEpisode && onPlayNext) {
      setShowNextEpisode(false);
      proactiveTriggeredRef.current = false;
      onPlayNext();
    } else {
      handleClose();
    }
  }, [nextEpisode, onPlayNext, media.type, handleClose]);

  // ═══════════════════════════════════════════════════════
  // 5. KEYBOARD — Atalhos + Navegação D-pad entre controles
  // ═══════════════════════════════════════════════════════
  const navigatePlayerControls = useCallback((dir: 'prev' | 'next') => {
    const list = containerRef.current?.querySelectorAll<HTMLElement>('[data-player-control]');
    if (!list?.length) return false;
    const arr = Array.from(list);
    const idx = arr.indexOf(document.activeElement as HTMLElement);
    if (idx < 0) return false;
    const nextIdx = dir === 'next' ? (idx + 1) % arr.length : (idx - 1 + arr.length) % arr.length;
    arr[nextIdx]?.focus();
    return true;
  }, []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Backspace') {
        e.preventDefault();

        if (showSubtitleMenu) {
          setShowSubtitleMenu(false);
          return;
        }
        handleClose();
        return;
      }

      // Navegação D-pad entre controles (quando um controle está focado)
      const active = document.activeElement as HTMLElement;
      const isControlFocused = showControls && containerRef.current?.contains(active) && active?.hasAttribute?.('data-player-control');
      if (isControlFocused) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          if (navigatePlayerControls('next')) {
            e.preventDefault();
            return;
          }
        }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          if (navigatePlayerControls('prev')) {
            e.preventDefault();
            return;
          }
        }
      }

      if (!videoRef.current) return;
      switch (e.key) {
        case 'Enter':
          e.preventDefault();
          // D-Pad Enter: se overlay de próximo episódio visível, reproduzir agora
          if (showNextEpisode && nextEpisode && onPlayNext) {
            cancelNextEpisode();
            onPlayNext();
            return;
          }
          // Caso contrário: toggle play/pause (troca instantânea)
          videoRef.current.paused ? videoRef.current.play() : videoRef.current.pause();
          break;
        case ' ':
        case 'k':
          e.preventDefault();
          videoRef.current.paused ? videoRef.current.play() : videoRef.current.pause();
          break;
        case 'ArrowLeft':
          e.preventDefault();
          videoRef.current.currentTime = Math.max(0, videoRef.current.currentTime - 10);
          break;
        case 'ArrowRight':
          e.preventDefault();
          videoRef.current.currentTime = Math.min(videoRef.current.duration, videoRef.current.currentTime + 10);
          break;
        case 'f':
          e.preventDefault();
          toggleFullscreen();
          break;
        case 'm':
          e.preventDefault();
          toggleMute();
          break;
        case 'ArrowUp':
          e.preventDefault();
          adjustVolume(0.1);
          break;
        case 'ArrowDown':
          e.preventDefault();
          adjustVolume(-0.1);
          break;

        case 'c':
          e.preventDefault();
          setShowSubtitleMenu(prev => !prev);
          break;
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [handleClose, toggleFullscreen, toggleMute, adjustVolume, showSubtitleMenu, showNextEpisode, nextEpisode, onPlayNext, cancelNextEpisode, showControls, navigatePlayerControls]);

  const handleTimeUpdate = useCallback(() => {
    if (videoRef.current) {
      setCurrentTime(videoRef.current.currentTime);
      setDuration(videoRef.current.duration || 0);
    }
  }, []);

  const handleCanPlay = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (savedProgress > 10 && !hasAppliedResume.current) {
      hasAppliedResume.current = true;
      v.currentTime = savedProgress;
      setShowResumeToast(true);
      console.log(`[Player] ▶ Retomando de ${formatTime(savedProgress)}`);
      setTimeout(() => setShowResumeToast(false), 4000);
    }
    v.play().then(() => {
      v.muted = false;
      v.volume = 1;
      setIsMuted(false);
      setVolume(1);
    }).catch(() => { });
  }, [savedProgress]);

  const handleSeek = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!videoRef.current || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const pct = x / rect.width;
    videoRef.current.currentTime = pct * duration;
  }, [duration]);

  // ═══════════════════════════════════════════════════════
  // BUFFER PRELOAD — Preload inicial e próximo episódio
  // ═══════════════════════════════════════════════════════
  const activeUrl = alternativeUrl || media.stream_url || null;
  const isHLS = !!activeUrl && /\.m3u8(\?|$)/i.test(activeUrl);
  const isMP4 = !!activeUrl && /\.(mp4|m4v|webm|ogg)(\?|$)/i.test(activeUrl);
  const isDirectVideo = isMP4 || (!isHLS && !!activeUrl && !activeUrl.includes('youtube'));

  // Ref para evitar reinicialização duplicada
  const initUrlRef = useRef<string | null>(null);
  const initRetryRef = useRef<number>(-1);

  // ═══════════════════════════════════════════════════════
  // CORE: Inicialização do vídeo — Playback Nativo
  // ═══════════════════════════════════════════════════════
  useEffect(() => {
    if (activeUrl && !activeUrl.includes('youtube')) {
      console.log('[Player] Stream ativo via prop:', activeUrl.substring(0, 80));
    }
  }, [activeUrl, retryToken]);

  // Autoplay: quando vinheta termina, garantir que o video inicie com áudio
  useEffect(() => {
    if (showIntro) return;
    const v = videoRef.current;
    if (v && activeUrl && !activeUrl.includes('youtube')) {
      v.play().then(() => {
        v.muted = false;
        v.volume = 1;
        setIsMuted(false);
        setVolume(1);
      }).catch(() => { });
    }
  }, [showIntro, activeUrl]);

  // Preload do próximo episódio agora é feito pelo sistema proativo de 15s (seção 6)

  // ═══════════════════════════════════════════════════════
  // HELPERS
  // ═══════════════════════════════════════════════════════
  function formatTime(s: number): string {
    if (!isFinite(s) || s < 0) return '0:00';
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = Math.floor(s % 60);
    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
    return `${m}:${String(sec).padStart(2, '0')}`;
  }

  const progressPct = duration > 0 ? (currentTime / duration) * 100 : 0;

  // ═══════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════
  return (
    <div
      ref={containerRef}
      className="fixed inset-0 w-screen h-screen min-w-full min-h-screen bg-black z-9999 flex items-center justify-center overflow-hidden group"
      onMouseMove={resetControls}
      onClick={resetControls}
    >
      {/* ═══ VINHETA INTRO ═══ */}
      {showIntro && (
        <div className="absolute inset-0 z-[9999] bg-black flex items-center justify-center">
          <video
            ref={introVideoRef}
            src="/vinheta.mp4"
            className="absolute inset-0 w-full h-full min-w-full min-h-full object-cover"
            autoPlay
            muted
            playsInline
            onEnded={skipIntro}
            onError={skipIntro}
            onLoadedData={(e) => {
              const v = e.currentTarget;
              v.play().then(() => { v.muted = false; }).catch(() => { });
            }}
          />
          {/* Botão Pular */}
          <button
            onClick={skipIntro}
            className="absolute bottom-8 right-8 px-5 py-2 bg-white/10 backdrop-blur-md border border-white/20
              text-white text-xs uppercase tracking-[2px] font-semibold rounded-full
              hover:bg-white/20 transition-all duration-200"
          >
            Pular ›
          </button>
        </div>
      )}

      {/* ═══ VIDEO SOURCE ═══ */}
      {activeUrl && !streamError && !activeUrl.includes('youtube') ? (
        <video
          key={`player-video`}
          ref={videoRef}
          src={activeUrl}
          className="absolute inset-0 w-full h-full min-w-full min-h-full object-cover"
          autoPlay={!!activeUrl && !activeUrl.includes('youtube')}
          muted={isMuted}
          playsInline
          preload="auto"
          crossOrigin={activeUrl.includes('supabase') ? 'anonymous' : undefined}
          onCanPlay={handleCanPlay}
          onPlaying={() => {
            const v = videoRef.current;
            if (v) {
              v.muted = false;
              v.volume = 1;
              setIsMuted(false);
              setVolume(1);
            }
          }}
          onTimeUpdate={handleTimeUpdate}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={handleVideoEnded}
          onError={!isHLS ? handleVideoError : undefined}
        />
      ) : connectionError ? (
        <div className="absolute inset-0 flex items-center justify-center bg-black">
          <div className="z-10 text-center flex flex-col items-center gap-4">
            <VideoOff className="w-16 h-16 text-white/60" />
            <p className="text-2xl text-white font-black uppercase tracking-widest">Erro de Conexão</p>
            <button
              ref={retryButtonRef}
              onClick={() => {
                setStreamError(false);
                setConnectionError(false);
                triedAlternative.current = false;
                setRetryToken((t) => t + 1);
                setIsPlaying(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  setStreamError(false);
                  setConnectionError(false);
                  triedAlternative.current = false;
                  setRetryToken((t) => t + 1);
                  setIsPlaying(true);
                }
              }}
              tabIndex={0}
              className="px-6 py-3 bg-red-600 hover:bg-red-500 text-white font-black rounded-xl transition-all focus:outline-none focus:ring-2 focus:ring-white/60"
            >
              Tentar Novamente
            </button>
          </div>
        </div>
      ) : loadingFallback ? (
        <div className="absolute inset-0 flex items-center justify-center bg-black">
          <div className="w-12 h-12 border-4 border-red-600 border-t-transparent rounded-full animate-spin" />
          <p className="absolute mt-20 text-white/40 text-xs uppercase tracking-widest">Buscando stream...</p>
        </div>
      ) : fallbackTrailer ? (
        <div className="absolute inset-0 w-full h-full min-w-full min-h-full bg-black">
          <iframe
            src={`https://www.youtube.com/embed/${fallbackTrailer}?autoplay=1&rel=0&modestbranding=1`}
            className="absolute inset-0 w-full h-full min-w-full min-h-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            title={`${media.title} - Trailer`}
          />
          <div className="absolute top-20 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 z-20 pointer-events-none">
            <div className="bg-red-600/90 text-white text-[10px] uppercase tracking-[0.3em] font-bold px-4 py-1.5 rounded-full backdrop-blur-sm">
              Trailer Oficial
            </div>
            <p className="text-white/50 text-[9px] uppercase tracking-widest">Stream não disponível — exibindo trailer</p>
          </div>
        </div>
      ) : (
        <div className="absolute inset-0 flex items-center justify-center bg-black">
          <img src={media.backdrop} alt="" className="absolute inset-0 w-full h-full object-cover opacity-30 blur-sm" />
          <div className="z-10 text-center">
            <VideoOff className="w-16 h-16 text-white/50 mb-4 mx-auto" />
            <p className="text-xl text-white font-medium italic uppercase tracking-widest">Conteúdo Temporariamente Indisponível</p>
          </div>
        </div>
      )}

      {/* ═══ RESUME TOAST ═══ */}
      {showResumeToast && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-50 animate-in fade-in slide-in-from-top-4 duration-500">
          <div className="bg-white/10 backdrop-blur-2xl rounded-2xl px-6 py-3 border border-white/20 shadow-2xl">
            <p className="text-sm text-white/90 flex items-center gap-2">
              <Play size={14} fill="white" className="text-green-400" />
              Continuando de <strong className="text-green-400">{formatTime(savedProgress)}</strong>
            </p>
          </div>
        </div>
      )}

      {/* ═══ BUFFERING INDICATOR ═══ */}
      {isStreamBuffering && !showControls && (
        <div className="absolute inset-0 flex items-center justify-center z-20 pointer-events-none">
          <div className="flex flex-col items-center gap-3">
            <div className="w-12 h-12 border-4 border-red-600 border-t-transparent rounded-full animate-spin" />

          </div>
        </div>
      )}

      {/* ═══ HLS RETRY OVERLAY ═══ */}


      {/* ═══ SUBTITLE OVERLAY ═══ */}
      <SubtitleOverlay cue={currentCue} style={subtitleStyle} />

      {/* ═══ NEXT EPISODE OVERLAY — Proativo (15s antes do fim) ═══ */}
      {showNextEpisode && nextEpisode && (
        <div className="absolute bottom-28 right-8 z-50 animate-in fade-in slide-in-from-right-4 duration-500">
          <div className="bg-black/70 backdrop-blur-2xl border border-white/10 rounded-3xl p-6 max-w-sm w-80 shadow-2xl">
            <p className="text-white/40 text-xs uppercase tracking-[0.3em] font-bold mb-2">Próximo Episódio</p>
            <h3 className="text-lg font-black text-white mb-0.5">
              S{String(nextEpisode.season).padStart(2, '0')}E{String(nextEpisode.episode).padStart(2, '0')}
            </h3>
            <p className="text-white/70 text-sm mb-4">{nextEpisode.title}</p>

            <div className="flex items-center gap-4 mb-4">
              <div className="relative w-12 h-12">
                <svg className="w-12 h-12 -rotate-90" viewBox="0 0 48 48">
                  <circle cx="24" cy="24" r="20" fill="none" stroke="white" strokeOpacity="0.1" strokeWidth="3" />
                  <circle
                    cx="24" cy="24" r="20" fill="none" stroke="#E50914" strokeWidth="3"
                    strokeDasharray={`${(nextEpisodeCountdown / 15) * 125.7} 125.7`}
                    strokeLinecap="round"
                    className="transition-all duration-1000 ease-linear"
                  />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-sm font-black text-white">
                  {nextEpisodeCountdown}
                </span>
              </div>
              <p className="text-white/50 text-xs">Reproduzindo em {nextEpisodeCountdown}s...</p>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => { cancelNextEpisode(); onPlayNext?.(); }}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); cancelNextEpisode(); onPlayNext?.(); } }}
                tabIndex={0}
                className="flex-1 py-2.5 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl flex items-center justify-center gap-2 transition-colors focus:outline-none focus:ring-2 focus:ring-white/50 text-sm"
              >
                <SkipForward size={16} /> Reproduzir Agora
              </button>
              <button
                onClick={cancelNextEpisode}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); cancelNextEpisode(); } }}
                tabIndex={0}
                className="px-6 py-3 bg-white/10 hover:bg-white/20 text-white/70 font-bold rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-white/35"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══ TOP BAR ═══ */}
      <div className={`absolute top-0 inset-x-0 p-8 md:p-12 flex justify-between items-start transition-all duration-700 z-10 ${showControls ? 'opacity-100' : 'opacity-0 pointer-events-none'} bg-linear-to-b from-black/80 to-transparent`}>
        <div className="flex items-start gap-6">
          <button
            data-player-control
            onClick={handleClose}
            tabIndex={0}
            className="w-12 h-12 rounded-full glass border border-white/20 flex items-center justify-center hover:bg-white/10 transition-all focus:outline-none focus:ring-2 focus:ring-white/35"
            title="Voltar"
          >
            <ArrowLeft className="w-6 h-6 text-white" />
          </button>

          <div className="flex flex-col gap-2 mt-1">
            <span className="text-red-600 uppercase tracking-[0.5em] font-black text-[10px]">Redflix Player</span>
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={media.title}
                className="h-8 md:h-12 object-contain origin-left"
              />
            ) : (
              <h2 className="text-2xl md:text-5xl font-black tracking-tighter drop-shadow-2xl">{media.title}</h2>
            )}
            <div className="flex gap-4 items-center mt-2">
              {media.year && (
                <span className="text-xs text-white/40 font-bold uppercase tracking-widest bg-white/5 px-3 py-1 rounded-lg border border-white/10">
                  {media.year}
                </span>
              )}
              <span className="text-xs text-white/40 font-bold uppercase tracking-widest">
                {media.type === 'series' ? 'Série' : 'Filme'}
              </span>
            </div>
          </div>
        </div>
        <button
          data-player-control
          onClick={handleClose}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleClose(); } }}
          tabIndex={0}
          className="w-12 h-12 md:w-16 md:h-16 rounded-full glass border border-white/20 flex items-center justify-center hover:bg-red-600 transition-all shadow-2xl focus:outline-none focus:ring-2 focus:ring-white/35 focus:bg-red-600"
          title="Fechar Player"
        >
          <X className="w-6 h-6" />
        </button>
      </div>

      {/* ═══ CENTER CONTROLS ═══ */}
      {showControls && media.stream_url && (
        <div className="absolute inset-0 flex items-center justify-center z-10 pointer-events-none">
          <div className="flex gap-8 md:gap-16 items-center pointer-events-auto animate-in zoom-in-90 duration-300">
            <button
              data-player-control
              onClick={() => { if (videoRef.current) videoRef.current.currentTime -= 10; }}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (videoRef.current) videoRef.current.currentTime -= 10; } }}
              tabIndex={0}
              className="w-16 h-16 md:w-24 md:h-24 rounded-full glass border border-white/10 flex items-center justify-center hover:bg-white/10 transition-all focus:outline-none focus:ring-2 focus:ring-white/35 focus:bg-white/10"
              title="Retroceder 10s"
            >
              <Rewind className="w-6 h-6" />
            </button>
            <button
              data-player-control
              onClick={() => {
                if (videoRef.current) {
                  videoRef.current.paused ? videoRef.current.play() : videoRef.current.pause();
                }
              }}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (videoRef.current) { videoRef.current.paused ? videoRef.current.play() : videoRef.current.pause(); } } }}
              tabIndex={0}
              className="w-24 h-24 md:w-36 md:h-36 rounded-full glass border border-white/30 flex items-center justify-center hover:scale-110 active:scale-95 transition-all bg-white/5 focus:outline-none focus:ring-4 focus:ring-white/35 focus:scale-110"
              title={isPlaying ? 'Pausar' : 'Reproduzir'}
            >
              {isPlaying ? (
                <Pause className="w-10 h-10 text-red-600" />
              ) : (
                <Play className="w-10 h-10 text-red-600 ml-1" fill="currentColor" />
              )}
            </button>
            <button
              data-player-control
              onClick={() => { if (videoRef.current) videoRef.current.currentTime += 10; }}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (videoRef.current) videoRef.current.currentTime += 10; } }}
              tabIndex={0}
              className="w-16 h-16 md:w-24 md:h-24 rounded-full glass border border-white/10 flex items-center justify-center hover:bg-white/10 transition-all focus:outline-none focus:ring-2 focus:ring-white/35 focus:bg-white/10"
              title="Avançar 10s"
            >
              <FastForward className="w-6 h-6" />
            </button>
          </div>
        </div>
      )}

      {/* ═══ CAST OVERLAY — Glass Modal ═══ */}
      {showCastOverlay && cast.length > 0 && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xl animate-in fade-in duration-300">
          <div className="relative w-full max-w-6xl mx-4 bg-black/30 backdrop-blur-2xl border border-white/10 rounded-3xl p-8 shadow-2xl flex flex-col items-center">
            <button
              onClick={() => setShowCastOverlay(false)}
              className="absolute top-4 right-4 p-3 rounded-full bg-white/10 hover:bg-white/20 text-white transition-all"
            >
              <X size={24} />
            </button>

            <h2 className="text-3xl font-bold text-white mb-8 text-center uppercase tracking-widest">Elenco Principal</h2>

            <div className="w-full flex overflow-x-auto gap-8 pb-6 px-4 snap-x snap-mandatory scrollbar-hide items-start">
              {cast.map(actor => (
                <div key={actor.id} className="min-w-[140px] max-w-[140px] snap-center flex flex-col items-center gap-3 group select-none cursor-grab active:cursor-grabbing">
                  <div className="w-28 h-28 rounded-full overflow-hidden border-4 border-white/10 shadow-xl group-hover:scale-105 group-hover:border-white/30 transition-all duration-300 bg-white/5">
                    <img
                      src={getImageUrl(actor.profile_path, 'w200')}
                      alt={actor.name}
                      className="w-full h-full object-cover grayscale group-hover:grayscale-0 transition-all duration-500"
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                      draggable={false}
                    />
                  </div>
                  <div className="text-center w-full">
                    <h4 className="text-white font-bold text-sm leading-tight mb-1 drop-shadow-md group-hover:text-red-500 transition-colors">{actor.name}</h4>
                    <p className="text-white/60 text-xs font-semibold uppercase tracking-wider truncate px-1 border-t border-white/5 pt-1 mt-1">{actor.character}</p>
                  </div>
                </div>
              ))}
            </div>
            <p className="text-white/20 text-[10px] uppercase tracking-widest mt-4 animate-pulse">Deslize para ver mais</p>
          </div>
        </div>
      )}

      {/* ═══ BOTTOM BAR — Progress + Controls ═══ */}
      <div className={`absolute bottom-0 inset-x-0 transition-all duration-700 z-10 ${showControls ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8 pointer-events-none'}`}>
        {/* Progress Bar Scrubber */}
        {activeUrl && !activeUrl.includes('youtube') && !streamError && (
          <div className="px-8 md:px-12 mb-2">
            <div
              className="relative h-2 bg-white/10 rounded-full cursor-pointer group hover:h-3 transition-all"
              onClick={handleSeek}
            >
              <div
                className="absolute inset-y-0 left-0 bg-red-600 rounded-full transition-all"
                style={{ width: `${progressPct}%` }}
              />
              <div
                className="absolute top-1/2 -translate-y-1/2 w-4 h-4 bg-red-600 rounded-full shadow-lg opacity-0 group-hover:opacity-100 transition-opacity"
                style={{ left: `calc(${progressPct}% - 8px)` }}
              />
            </div>
            <div className="flex justify-between mt-1.5 text-[11px] text-white/40 font-mono">
              <span>{formatTime(currentTime)}</span>
              <span>-{formatTime(Math.max(0, duration - currentTime))}</span>
            </div>
          </div>
        )}

        {/* Bottom Controls */}
        <div className="px-8 md:px-12 pb-8 md:pb-12">
          <div className="glass p-4 md:p-6 rounded-4xl md:rounded-5xl border border-white/10 pointer-events-auto flex justify-between items-center shadow-2xl">
            <div className="flex gap-4 md:gap-8 items-center">
              <button
                data-player-control
                onClick={toggleMute}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); toggleMute(); } }}
                tabIndex={0}
                className="text-white/40 hover:text-red-500 transition-colors focus:outline-none focus:text-red-500 focus:ring-2 focus:ring-white/35 rounded-lg"
                title={isMuted ? 'Ativar som' : 'Mudo'}
              >
                {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              </button>
              <div className="hidden md:flex items-center w-24">
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={isMuted ? 0 : volume}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    setVolume(v);
                    if (videoRef.current) {
                      videoRef.current.volume = v;
                      videoRef.current.muted = v === 0;
                      setIsMuted(v === 0);
                    }
                  }}
                  aria-label="Volume"
                  className="w-full h-1 bg-white/20 rounded-full appearance-none cursor-pointer accent-red-600 focus:outline-none focus:ring-2 focus:ring-white/35 focus:ring-offset-1 focus:ring-offset-black"
                />
              </div>
              <SubtitleManager
                tracks={subtitleTracks}
                activeTrackId={activeSubtitleId}
                style={subtitleStyle}
                onSelectTrack={selectSubtitle}
                onLoadFile={loadSubtitleFile}
                onRemoveTrack={removeSubtitleTrack}
                onUpdateStyle={updateSubtitleStyle}
                onResetStyle={resetSubtitleStyle}
                isOpen={showSubtitleMenu}
                onToggle={() => setShowSubtitleMenu(prev => !prev)}
              />

              {/* Quality Selector removed due to no hls.js dependency */}

              {/* Cast Button */}
              {cast.length > 0 && (
                <button
                  data-player-control
                  onClick={() => setShowCastOverlay(true)}
                  tabIndex={0}
                  className={`text-white/40 hover:text-white transition-colors focus:outline-none focus:text-white focus:ring-2 focus:ring-white/35 rounded-lg ${showCastOverlay ? 'text-white' : ''}`}
                  title="Elenco"
                >
                  <Users className="w-5 h-5" />
                </button>
              )}
            </div>

            {/* Stream Info Badges removed due to no hls.js statistics */}

            <span className="text-white/30 text-xs font-bold uppercase tracking-widest hidden md:block">
              {media.title}
            </span>
          </div>

          <div className="flex gap-4 items-center">
            {nextEpisode && onPlayNext && (
              <button
                data-player-control
                onClick={onPlayNext}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onPlayNext?.(); } }}
                tabIndex={0}
                className="text-white/40 hover:text-red-500 transition-colors flex items-center gap-2 focus:outline-none focus:text-red-500 focus:ring-2 focus:ring-white/35 rounded-lg"
                title="Próximo Episódio"
              >
                <SkipForward className="w-5 h-5" />
                <span className="text-xs hidden md:inline">Próximo</span>
              </button>
            )}
            <button
              data-player-control
              onClick={toggleFullscreen}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); toggleFullscreen(); } }}
              tabIndex={0}
              className="text-white/40 hover:text-red-500 transition-colors focus:outline-none focus:text-red-500 focus:ring-2 focus:ring-white/35 rounded-lg"
              title="Tela Cheia (F)"
            >
              <Maximize className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Player;
