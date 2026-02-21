import React, { useEffect, useState, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Media } from '../types';
import { Play, Info, Plus, Clock } from 'lucide-react';
import { playSelectSound } from '../utils/soundEffects';
import { getMediaDetailsByID, getLogo, fetchBannerSeriesByIds, BANNER_TMDB_IDS } from '../services/tmdb';

interface HeroBannerProps {
  mediaType?: 'movie' | 'tv' | 'all';
  onPlayMedia?: (media: Media) => void;
  onSelectMedia?: (media: Media) => void;
  dbMedia?: Media[];
  onBackdropChange?: (url: string) => void;
}

const TRAILER_OVERRIDES: Record<number, string> = {
  2288: 'C2ssQOyVJqQ',   // Prison Break
  37680: 'k13aNEQKawA',   // Suits (Homens de Terno)
  119051: 'f6wgSkW7giQ',  // Wandinha (Wednesday)
};
const POSTER_DURATION = 5000;   // 5s mostrando poster
const TRAILER_DURATION = 15000; // 15s de trailer
const LOGO_CACHE_KEY = 'redx-logo-cache-v2'; // v2 = só pt-BR/pt, sem en
const TRAILER_CACHE_KEY = 'redx-trailer-cache';

/**
 * HeroBanner — Séries curadas (Prison Break, Suits, White Collar, Breaking Bad, Vikings, Dexter, Two and a Half Men, Wandinha)
 * - Poster 5s → Trailer 15s → próximo slide
 * - Logo: só pt-BR ou pt (sem inglês); fallback: título em pt-BR
 */
const HeroBanner: React.FC<HeroBannerProps> = ({ mediaType = 'all', onPlayMedia, onSelectMedia, dbMedia, onBackdropChange }) => {
  const [bannerItems, setBannerItems] = useState<Media[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [trailerKey, setTrailerKey] = useState<string | null>(null);
  const [showTrailer, setShowTrailer] = useState(false);

  const logoCache = useRef<Map<string, string | null>>(new Map());
  const trailerCache = useRef<Map<string, string | null>>(new Map());

  // Carregar caches do localStorage
  useEffect(() => {
    try {
      const savedLogo = localStorage.getItem(LOGO_CACHE_KEY);
      const arrLogo = savedLogo ? JSON.parse(savedLogo) as [string, string | null][] : [];
      logoCache.current = Array.isArray(arrLogo) ? new Map(arrLogo) : new Map();
    } catch { logoCache.current = new Map(); }
    try {
      const savedTrailer = localStorage.getItem(TRAILER_CACHE_KEY);
      const arrTrailer = savedTrailer ? JSON.parse(savedTrailer) as [string, string | null][] : [];
      trailerCache.current = Array.isArray(arrTrailer) ? new Map(arrTrailer) : new Map();
    } catch { trailerCache.current = new Map(); }
  }, []);

  // Buscar séries curadas do banner (Prison Break, Suits, White Collar, etc.)
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        // Prioriza dbMedia que tenha as séries curadas; senão busca no TMDB
        let items: Media[] = [];
        if (dbMedia && dbMedia.length > 0) {
          const withImages = dbMedia.filter(m => m && (m.backdrop || m.poster));
          const curated = withImages.filter(m => m.tmdb_id && BANNER_TMDB_IDS.includes(Number(m.tmdb_id)));
          curated.sort((a, b) => BANNER_TMDB_IDS.indexOf(Number(a.tmdb_id)) - BANNER_TMDB_IDS.indexOf(Number(b.tmdb_id)));
          const rest = withImages.filter(m => !m.tmdb_id || !BANNER_TMDB_IDS.includes(Number(m.tmdb_id)));
          items = [...curated, ...rest].slice(0, BANNER_TMDB_IDS.length);
        }
        if (items.length < BANNER_TMDB_IDS.length) {
          const tmdbItems = await fetchBannerSeriesByIds(BANNER_TMDB_IDS);
          if (tmdbItems.length > 0) {
            items = tmdbItems;
          }
        }
        if (!cancelled && items.length > 0) {
          setBannerItems(items);
        }
      } catch (err) {
        console.warn('[HeroBanner] TMDB falhou, usando dbMedia:', err);
        if (!cancelled && dbMedia && dbMedia.length > 0) {
          const withImages = dbMedia.filter(m => (m.backdrop || m.poster)).slice(0, BANNER_TMDB_IDS.length);
          setBannerItems(withImages);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [dbMedia?.length, mediaType]);

  // Fluxo: 5s poster → trailer entra → 15s trailer → próximo slide
  useEffect(() => {
    if (bannerItems.length <= 0) return;
    setShowTrailer(false);

    const trailerTimer = setTimeout(() => setShowTrailer(true), POSTER_DURATION);
    const nextTimer = setTimeout(() => {
      setCurrentIndex(prev => (prev + 1) % bannerItems.length);
    }, POSTER_DURATION + TRAILER_DURATION);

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

    if (movie.logo_url) {
      setLogoUrl(movie.logo_url);
    } else if (logoCache.current.has(cacheKey)) {
      setLogoUrl(logoCache.current.get(cacheKey) || null);
    } else {
      setLogoUrl(null);
    }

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
        if (!details) return;
        let logo = details.logo || null;
        if (needsLogo && !logo) {
          const fallback = await getLogo(tmdbId, mediaType);
          logo = fallback || null;
        }
        if (needsLogo) {
          logoCache.current.set(cacheKey, logo);
          setLogoUrl(prev => prev || logo);
          try { localStorage.setItem(LOGO_CACHE_KEY, JSON.stringify(Array.from(logoCache.current.entries()))); } catch {}
        }
        if (needsTrailer) {
          const key = overrideKey || details.trailer || null;
          trailerCache.current.set(cacheKey, key);
          setTrailerKey(prev => prev || key);
          try { localStorage.setItem(TRAILER_CACHE_KEY, JSON.stringify(Array.from(trailerCache.current.entries()))); } catch {}
        }
      }).catch(() => {
        if (needsLogo) logoCache.current.set(cacheKey, null);
        if (needsTrailer) trailerCache.current.set(cacheKey, null);
      });
    }
  }, [currentIndex, bannerItems]);

  useEffect(() => {
    const movie = bannerItems[currentIndex];
    const url = movie?.backdrop || movie?.poster || '';
    if (url && onBackdropChange) onBackdropChange(url);
  }, [bannerItems, currentIndex, onBackdropChange]);

  if (loading || bannerItems.length === 0) {
    return (
      <div className="h-[85vh] bg-[#080808] animate-pulse flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-[#c41a1a] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const movie = bannerItems[currentIndex];
  const backdropUrl = movie.backdrop || movie.poster || '';

  const year = movie.year || (movie.release_date ? new Date(movie.release_date).getFullYear() : null) || (movie.first_air_date ? new Date(movie.first_air_date).getFullYear() : null);
  const rating = typeof movie.rating === 'number' ? movie.rating : parseFloat(String(movie.rating || '0'));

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

  return (
    <div className="absolute top-0 left-0 w-screen h-[85vh] overflow-hidden z-0">
      <div className="relative h-full w-full overflow-hidden bg-black group">
        <AnimatePresence mode="wait">
          <motion.div
            key={`banner-${movie.id}-${currentIndex}`}
            initial={{ opacity: 0, x: 60 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -60 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0"
          >
            {/* Poster/Backdrop — visível 5s */}
            <div className="absolute inset-0 w-full h-full">
              <img
                src={backdropUrl}
                alt={movie.title}
                className="w-full h-full object-cover"
                loading="eager"
              />
            </div>

            {/* Trailer — aparece após 5s, dura 15s */}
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
                <div className="absolute inset-0 bg-black/30" />
              </motion.div>
            )}

            {/* Gradientes — layout redvscode-clone */}
            <div className="absolute inset-0 bg-linear-to-r from-black/80 via-black/40 to-transparent z-20" />
            <div className="absolute inset-0 bg-linear-to-t from-black via-transparent to-transparent z-20" />

            {/* ═══ CARD GLASS VISIONOS (layout redvscode-clone) ═══ */}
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
                  backdropFilter: 'blur(40px) saturate(1.6)',
                  WebkitBackdropFilter: 'blur(40px) saturate(1.6)',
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
                      className="max-h-[44px] max-w-[200px] w-auto object-contain drop-shadow-[0_2px_12px_rgba(0,0,0,0.7)]"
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

                {/* Botão Assistir + Ícones circulares (estilo redvscode-clone) */}
                <motion.div
                  initial={{ y: 10, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.5, duration: 0.6 }}
                  className="flex items-center gap-3 w-full mt-1"
                  data-nav-row={1}
                >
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

        {/* Indicadores visuais (barrinhas com progresso — layout redvscode-clone) */}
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
              {idx === currentIndex && (
                <div
                  className="h-full rounded-full bg-[#E50914]"
                  style={{
                    animation: `banner-progress ${(POSTER_DURATION + TRAILER_DURATION) / 1000}s linear forwards`,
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
