import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Media } from '../types';
import { Play, Info, Plus, Clock } from 'lucide-react';
import { playSelectSound } from '@/utils/soundEffects';
import { getLogo, getMediaDetailsByID, getBannerSeriesFromTMDB } from '@/services/tmdb';

interface HeroBannerProps {
  mediaType?: 'movie' | 'tv' | 'all';
  onPlayMedia?: (media: Media) => void;
  onSelectMedia?: (media: Media) => void;
  dbMedia?: Media[];
  onBackdropChange?: (url: string) => void;
}

// Trailers customizados (YouTube video ID)
const TRAILER_OVERRIDES: Record<number, string> = {
  2288: 'C2ssQOyVJqQ', // Prison Break (corrigido)
  37680: 'k13aNEQKawA', // Suits (Homens de Terno)
};

// TMDB IDs das séries do banner (ordem do slide) — poster 5s, trailer 15s, troca
const BANNER_TMDB_IDS = [
  2288,   // 1. Prison Break
  37680,  // 2. Suits
  21510,  // 3. White Collar
  1396,   // 4. Breaking Bad
  44217,  // 5. Vikings
  1405,   // 6. Dexter
  2691,   // 8. Two and a Half Men
  119051, // 9. Wandinha (Wednesday)
];

/**
 * HeroBanner — Versão 100% Supabase
 * Exibe séries curadas no banner principal com backdrop + info do conteúdo real.
 */
// Tempo em ms
const BACKDROP_DURATION = 5000;  // 5s mostrando só a imagem
const TRAILER_DURATION = 15000;  // 15s de trailer antes de trocar

const HeroBanner: React.FC<HeroBannerProps> = ({ mediaType = 'all', onPlayMedia, onSelectMedia, dbMedia, onBackdropChange }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [trailerKey, setTrailerKey] = useState<string | null>(null);
  const [showTrailer, setShowTrailer] = useState(false);
  const [tmdbFallback, setTmdbFallback] = useState<Media[]>([]);
  const isMountedRef = useRef(true);
  // Cache TMDB persistente em localStorage (sobrevive entre sessões)
  const logoCache = useRef<Map<string, string | null>>(new Map());
  const trailerCache = useRef<Map<string, string | null>>(new Map());

  // Carregar caches do localStorage na montagem
  useEffect(() => {
    try {
      const savedLogos = localStorage.getItem('redx-logo-cache');
      if (savedLogos) {
        const arr = JSON.parse(savedLogos) as [string, string | null][];
        if (Array.isArray(arr)) arr.forEach(([k, v]) => logoCache.current.set(k, v));
      }
    } catch { }
    try {
      const savedTrailers = localStorage.getItem('redx-trailer-cache');
      if (savedTrailers) {
        const arr = JSON.parse(savedTrailers) as [string, string | null][];
        if (Array.isArray(arr)) arr.forEach(([k, v]) => trailerCache.current.set(k, v));
      }
    } catch { }
  }, []);

  // Filtrar conteúdo — prioriza séries curadas do banner (5s poster, 15s trailer, troca)
  const bannerItemsFromCatalog = useMemo(() => {
    let filtered = (dbMedia && Array.isArray(dbMedia)) ? dbMedia.filter(m => m != null) : [];
    if (filtered.length === 0) return [];

    if (mediaType === 'movie') filtered = filtered.filter(m => m.type === 'movie');
    else if (mediaType === 'tv') filtered = filtered.filter(m => m.type === 'series');

    const withImages = filtered.filter(m => m.backdrop || m.poster);
    const curated: Media[] = [];
    const rest: Media[] = [];

    for (const item of withImages) {
      if (item.tmdb_id && BANNER_TMDB_IDS.includes(Number(item.tmdb_id))) curated.push(item);
      else rest.push(item);
    }

    curated.sort((a, b) => BANNER_TMDB_IDS.indexOf(Number(a.tmdb_id)) - BANNER_TMDB_IDS.indexOf(Number(b.tmdb_id)));
    rest.sort((a, b) => parseFloat(String(b.rating || '0')) - parseFloat(String(a.rating || '0')));

    return [...curated, ...rest].slice(0, 9);
  }, [dbMedia, mediaType]);

  // Fallback TMDB quando catálogo não tem as 9 séries
  useEffect(() => {
    if (bannerItemsFromCatalog.length >= 9) return;
    getBannerSeriesFromTMDB()
      .then(data => { if (isMountedRef.current) setTmdbFallback(data); })
      .catch(() => { if (isMountedRef.current) setTmdbFallback([]); });
  }, [bannerItemsFromCatalog.length]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => { isMountedRef.current = false; };
  }, []);

  const bannerItems = bannerItemsFromCatalog.length > 0 ? bannerItemsFromCatalog : tmdbFallback;

  // ═══ FLUXO: 5s poster/backdrop → trailer entra → 15s de trailer → próximo slide ═══
  const prevIndexRef = useRef<number>(-1);
  const prevLengthRef = useRef(0);
  useEffect(() => {
    if (bannerItems.length === 0) return;
    // Só resetar quando trocar de slide ou quando carregar itens pela primeira vez
    const indexChanged = prevIndexRef.current !== currentIndex;
    const justLoaded = prevLengthRef.current === 0;
    prevIndexRef.current = currentIndex;
    prevLengthRef.current = bannerItems.length;
    if (!indexChanged && !justLoaded) return;

    setShowTrailer(false);

    // Proteção: Se a lista mudou e o index ficou fora, reseta para 0
    if (currentIndex >= bannerItems.length) {
      setCurrentIndex(0);
      return;
    }

    const trailerTimer = setTimeout(() => setShowTrailer(true), BACKDROP_DURATION);
    const nextTimer = setTimeout(() => {
      if (bannerItems.length > 1) {
        setCurrentIndex(prev => (prev + 1) % bannerItems.length);
      }
    }, BACKDROP_DURATION + TRAILER_DURATION);

    return () => {
      clearTimeout(trailerTimer);
      clearTimeout(nextTimer);
    };
  }, [currentIndex, bannerItems.length]);

  // Buscar logo + trailer do TMDB para o item atual
  useEffect(() => {
    const movie = bannerItems[currentIndex];
    if (!movie) { setLogoUrl(null); setTrailerKey(null); return; }

    const cacheKey = `${movie.tmdb_id}_${movie.type}`;

    // Logo — cache hit ou media.logo_url
    if (movie.logo_url) {
      setLogoUrl(movie.logo_url);
    } else if (logoCache.current.has(cacheKey)) {
      setLogoUrl(logoCache.current.get(cacheKey) || null);
    } else {
      setLogoUrl(null);
    }

    // Trailer — override > media.trailer_key > cache > TMDB
    const overrideKey = movie.tmdb_id ? TRAILER_OVERRIDES[Number(movie.tmdb_id)] : undefined;
    if (overrideKey) {
      setTrailerKey(overrideKey);
    } else if (movie.trailer_key) {
      setTrailerKey(movie.trailer_key);
    } else if (trailerCache.current.has(cacheKey)) {
      setTrailerKey(trailerCache.current.get(cacheKey) || null);
    } else {
      setTrailerKey(null);
    }

    const needsLogo = !movie.logo_url && !logoCache.current.has(cacheKey);
    const needsTrailer = !overrideKey && !movie.trailer_key && !trailerCache.current.has(cacheKey);

    if ((needsLogo || needsTrailer) && movie.tmdb_id && Number(movie.tmdb_id) > 0) {
      const tmdbId = Number(movie.tmdb_id);
      const mediaType = movie.type as 'movie' | 'series';
      getMediaDetailsByID(tmdbId, mediaType).then(async details => {
        if (!details || !isMountedRef.current) return;
        let logo = details.logo || null;
        if (needsLogo && !logo) {
          const fallbackLogo = await getLogo(tmdbId, mediaType);
          logo = fallbackLogo || null;
        }
        if (!isMountedRef.current) return;
        if (needsLogo) {
          logoCache.current.set(cacheKey, logo);
          setLogoUrl(prev => prev || logo);
          try { localStorage.setItem('redx-logo-cache', JSON.stringify(Array.from(logoCache.current.entries()))); } catch { }
        }
        if (needsTrailer) {
          const key = overrideKey || details.trailer || null;
          trailerCache.current.set(cacheKey, key);
          setTrailerKey(prev => prev || key);
          try { localStorage.setItem('redx-trailer-cache', JSON.stringify(Array.from(trailerCache.current.entries()))); } catch { }
        }
      }).catch(() => {
        if (needsLogo) logoCache.current.set(cacheKey, null);
        if (needsTrailer) trailerCache.current.set(cacheKey, null);
      });
    }
  }, [currentIndex, bannerItems]);

  // ─── TODOS OS HOOKS ANTES DE QUALQUER RETURN CONDICIONAL ───
  const movie = bannerItems[currentIndex];
  const backdropUrl = movie?.backdrop || movie?.poster || '';

  // Notificar o parent sobre o backdrop atual para uso como fundo da página
  useEffect(() => {
    if (backdropUrl && onBackdropChange) onBackdropChange(backdropUrl);
  }, [backdropUrl, onBackdropChange]);

  // Preload do backdrop do próximo slide para eliminar flash na transição
  useEffect(() => {
    if (bannerItems.length < 2) return;
    const nextIndex = (currentIndex + 1) % bannerItems.length;
    const nextItem = bannerItems[nextIndex];
    const nextBackdrop = nextItem?.backdrop || nextItem?.poster;
    if (nextBackdrop) {
      const img = new Image();
      img.src = nextBackdrop;
    }
  }, [currentIndex, bannerItems]);

  // Return condicional APÓS todos os hooks
  if (bannerItems.length === 0 || !movie) {
    return (
      <div className="absolute inset-0 w-full h-full bg-black animate-pulse flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-[#E50914] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const year = movie.year || (movie.release_date ? new Date(movie.release_date).getFullYear() : null) || (movie.first_air_date ? new Date(movie.first_air_date).getFullYear() : null);
  const rating = typeof movie.rating === 'number' ? movie.rating : parseFloat(String(movie.rating || '0'));

  // Release curto — máx 3 linhas
  const releaseLines: string[] = [];
  const dateStr = movie.release_date || movie.first_air_date;
  if (dateStr) {
    try {
      const d = new Date(dateStr);
      const y = d.getFullYear();
      const m = d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
      const day = d.getDate();
      if (day > 0 && m) releaseLines.push(`${day} ${m}`, String(y));
      else if (m) releaseLines.push(`${m} ${y}`);
      else releaseLines.push(String(y));
    } catch { if (year) releaseLines.push(String(year)); }
  } else if (year) releaseLines.push(String(year));
  const genres = (movie.genre || []).slice(0, 2).join(' · ');
  if (genres && releaseLines.length < 3) releaseLines.push(genres);

  // Converter rating TMDB (0-10) em estrelas (0-5)
  const starCount = Math.round((rating / 10) * 5);
  const stars = Array.from({ length: 5 }, (_, i) => i < starCount);

  return (
    <div className="absolute inset-0 w-full h-full overflow-hidden z-0">
      <div className="relative w-full h-full overflow-hidden bg-black group">
        <AnimatePresence mode='wait'>
          <motion.div
            key={`banner-${movie.id}-${currentIndex}`}
            initial={{ opacity: 0, x: 80 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -80 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0"
          >
            {/* === FUNDO: BACKDROP — largura e altura total === */}
            <div className="absolute inset-0 w-full h-full">
              <img
                src={backdropUrl}
                alt={movie.title}
                className="absolute inset-0 w-full h-full object-cover object-center min-w-full min-h-full"
                loading="eager"
              />
            </div>

            {/* === TRAILER YOUTUBE (aparece após 5s com fade) === */}
            {showTrailer && trailerKey && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 1.2 }}
                className="absolute inset-0 z-10 overflow-hidden"
              >
                <iframe
                  title={`Trailer ${movie.title}`}
                  className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[177.78vh] h-[56.25vw] min-w-full min-h-full pointer-events-none"
                  src={`https://www.youtube.com/embed/${trailerKey}?autoplay=1&mute=1&controls=0&showinfo=0&rel=0&loop=1&playlist=${trailerKey}&modestbranding=1&iv_load_policy=3&disablekb=1`}
                  frameBorder="0"
                  allow="autoplay; encrypted-media"
                />
                {/* Overlay escuro sobre trailer para manter legibilidade */}
                <div className="absolute inset-0 bg-black/30" />
              </motion.div>
            )}

            {/* Gradientes removidos — imagem mais clara */}

            {/* ═══ CARD GLASS VISIONOS ═══ */}
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
              className="absolute bottom-[14%] left-12 z-30 w-[380px] max-w-[90vw]"
            >
              <div
                className="rounded-3xl border border-white/[0.12] p-7 flex flex-col items-center text-center gap-4"
                style={{
                  background: 'linear-gradient(135deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.03) 100%)',
                  backdropFilter: 'blur(16px) saturate(1.4)',
                  WebkitBackdropFilter: 'blur(16px) saturate(1.4)',
                  boxShadow: '0 8px 32px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.1)',
                }}
              >
                {/* Logo + Release curto (máx 3 linhas) */}
                <motion.div
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.2, duration: 0.7 }}
                  className="w-full flex flex-col items-center gap-1"
                >
                  {logoUrl ? (
                    <img
                      src={logoUrl}
                      alt={movie.title}
                      className="max-h-[72px] max-w-[280px] w-auto object-contain object-left drop-shadow-[0_2px_12px_rgba(0,0,0,0.7)]"
                    />
                  ) : (
                    <h2 className="text-lg font-black text-white drop-shadow-2xl leading-tight tracking-wide uppercase">
                      {movie.title}
                    </h2>
                  )}
                  {releaseLines.length > 0 && (
                    <div className="flex flex-col items-center gap-0.5 text-center w-full" style={{ maxHeight: '3.6em' }}>
                      {releaseLines.slice(0, 3).map((line, i) => (
                        <span key={i} className="text-[11px] font-bold text-white/70 uppercase tracking-[0.2em] leading-tight truncate max-w-full">
                          {line}
                        </span>
                      ))}
                    </div>
                  )}
                </motion.div>

                {/* Botão Assistir + Ícones circulares (estilo referência) */}
                <motion.div
                  initial={{ y: 10, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.5, duration: 0.6 }}
                  className="flex items-center gap-3 w-full mt-1"
                  data-nav-row={1}
                >
                  {/* Assistir — botão principal branco com ícone preto */}
                  <button
                    tabIndex={0}
                    data-nav-item
                    data-nav-col={0}
                    className="flex-1 flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl
                      bg-white text-black font-bold text-sm
                      hover:bg-white/95 hover:scale-[1.02] active:scale-95
                      transition-all duration-200 outline-none
                      focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
                    onClick={() => {
                      playSelectSound();
                      if (onPlayMedia) onPlayMedia(movie);
                      else if (onSelectMedia) onSelectMedia(movie);
                    }}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); (e.target as HTMLElement).click(); } }}
                  >
                    <Play size={16} fill="black" /> Assistir
                  </button>

                  {/* + (Minha Lista) — circular escuro */}
                  <button
                    tabIndex={0}
                    data-nav-item
                    data-nav-col={1}
                    className="w-11 h-11 flex items-center justify-center rounded-full
                      bg-black/70 text-white border border-white/20
                      hover:bg-black/90 hover:scale-110 active:scale-95
                      transition-all duration-200 outline-none
                      focus-visible:ring-2 focus-visible:ring-white focus-visible:scale-110"
                    title="Minha Lista"
                    onClick={() => { playSelectSound(); }}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); (e.target as HTMLElement).click(); } }}
                  >
                    <Plus size={18} strokeWidth={2.5} />
                  </button>

                  {/* Relógio (Assistir Depois) — circular escuro */}
                  <button
                    tabIndex={0}
                    data-nav-item
                    data-nav-col={2}
                    className="w-11 h-11 flex items-center justify-center rounded-full
                      bg-black/70 text-white border border-white/20
                      hover:bg-black/90 hover:scale-110 active:scale-95
                      transition-all duration-200 outline-none
                      focus-visible:ring-2 focus-visible:ring-white focus-visible:scale-110"
                    title="Assistir Depois"
                    onClick={() => { playSelectSound(); }}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); (e.target as HTMLElement).click(); } }}
                  >
                    <Clock size={18} strokeWidth={2} />
                  </button>

                  {/* Info (Detalhes) — circular escuro */}
                  <button
                    tabIndex={0}
                    data-nav-item
                    data-nav-col={3}
                    className="w-11 h-11 flex items-center justify-center rounded-full
                      bg-black/70 text-white border border-white/20
                      hover:bg-black/90 hover:scale-110 active:scale-95
                      transition-all duration-200 outline-none
                      focus-visible:ring-2 focus-visible:ring-white focus-visible:scale-110"
                    title="Detalhes"
                    onClick={() => {
                      playSelectSound();
                      if (onSelectMedia) onSelectMedia(movie);
                    }}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); (e.target as HTMLElement).click(); } }}
                  >
                    <Info size={18} strokeWidth={2} />
                  </button>
                </motion.div>
              </div>
            </motion.div>
          </motion.div>
        </AnimatePresence>

        {/* Indicadores visuais (barrinhas com progresso) */}
        <div className="absolute bottom-6 right-12 flex gap-2 z-30">
          {bannerItems.map((_, idx) => (
            <button
              key={idx}
              onClick={() => {
                setShowTrailer(false);
                setCurrentIndex(idx);
              }}
              aria-label={`Slide ${idx + 1}`}
              className={`h-1 rounded-full transition-all duration-500 cursor-pointer ${idx === currentIndex ? 'w-8 bg-white' : 'w-1.5 bg-white/30'}`}
            >
              {/* Barra de progresso animada no item ativo */}
              {idx === currentIndex && (
                <div
                  className="h-full rounded-full bg-[#E50914]"
                  style={{
                    animation: `banner-progress ${(BACKDROP_DURATION + TRAILER_DURATION) / 1000}s linear forwards`,
                  }}
                />
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default HeroBanner;
