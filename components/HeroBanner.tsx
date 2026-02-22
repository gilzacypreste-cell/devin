import React, { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Media } from '../types';
import { playSelectSound } from '../utils/soundEffects';
import { extractYoutubeVideoId } from '../utils/youtubeUtils';
import { getMediaDetailsByID, getLogo, getTrailer, fetchBannerSeriesByIds, BANNER_TMDB_IDS, TRAILER_OVERRIDES } from '../services/tmdb';
import { Play, Info } from 'lucide-react';

interface HeroBannerProps {
  mediaType?: 'movie' | 'tv' | 'all' | 'kids';
  onPlayMedia?: (media: Media) => void;
  onSelectMedia?: (media: Media) => void;
  dbMedia?: Media[];
  onBackdropChange?: (url: string) => void;
  /** Estilo Kids: card de vidro com logo + 4 botões (Assistir, +, Relógio, Info) e trailer */
  variant?: 'default' | 'glass';
}

const POSTER_DURATION = 6000;   // 6s por poster — transição silenciosa (variant default)
const BACKDROP_DURATION = 5000;  // 5s backdrop antes do trailer (variant glass)
const TRAILER_DURATION = 15000;  // 15s trailer (variant glass)
const LOGO_CACHE_KEY = 'redx-logo-cache-v4';
const TRAILER_CACHE_KEY = 'redx-trailer-cache-v2';

/* TV Box safe: sem backdrop-filter (substitui visionGlass) */
const tvSafeGlass = (opacity = 0.12) => ({
  background: `rgba(255, 255, 255, ${opacity})`,
  border: '1px solid rgba(255, 255, 255, 0.12)',
  boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
});

/**
 * HeroBanner — variant default: logo + release, clique abre detalhes.
 * variant glass: card de vidro com logo + 4 botões (igual Kids), trailer após 5s.
 */
const HeroBanner: React.FC<HeroBannerProps> = ({ mediaType = 'all', onPlayMedia, onSelectMedia, dbMedia, onBackdropChange, variant = 'default' }) => {
  const [bannerItems, setBannerItems] = useState<Media[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [trailerKey, setTrailerKey] = useState<string | null>(null);
  const [showTrailer, setShowTrailer] = useState(false);

  const logoCache = useRef<Map<string, string | null>>(new Map());
  const trailerCache = useRef<Map<string, string | null>>(new Map());

  useEffect(() => {
    try {
      const savedLogo = localStorage.getItem(LOGO_CACHE_KEY);
      const arrLogo = savedLogo ? JSON.parse(savedLogo) as [string, string | null][] : [];
      logoCache.current = Array.isArray(arrLogo) ? new Map(arrLogo) : new Map();
      const savedTrailers = localStorage.getItem(TRAILER_CACHE_KEY);
      const arrTrailers = savedTrailers ? JSON.parse(savedTrailers) as [string, string | null][] : [];
      if (Array.isArray(arrTrailers)) {
        arrTrailers.forEach(([k, v]) => {
          const valid = v ? (extractYoutubeVideoId(v) || v) : null;
          if (valid && extractYoutubeVideoId(valid)) trailerCache.current.set(k, valid);
        });
      }
    } catch { logoCache.current = new Map(); }
  }, []);

  // Buscar conteúdo do banner — APENAS séries curadas (Prison Break, Suits, White Collar, Vikings, etc.)
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        let items: Media[] = [];
        if (mediaType === 'kids' && dbMedia && dbMedia.length > 0) {
          items = dbMedia.filter(m => m && (m.backdrop || m.poster)).slice(0, 12);
        } else {
          items = await fetchBannerSeriesByIds(BANNER_TMDB_IDS);
        }
        if (!cancelled && items.length > 0) {
          setBannerItems(items);
          // Pré-carregar trailers para evitar race condition (trailer pronto antes de showTrailer)
          if (variant === 'glass') {
            items.forEach(m => {
              if (!m.tmdb_id || Number(m.tmdb_id) <= 0) return;
              const key = `${m.tmdb_id}_${m.type}`;
              if (trailerCache.current.has(key)) return;
              const override = TRAILER_OVERRIDES[Number(m.tmdb_id)];
              if (override) {
                trailerCache.current.set(key, override);
                return;
              }
              const raw = m.trailer_key || (m as any).trailer_url;
              const fromMedia = raw ? extractYoutubeVideoId(raw) : null;
              if (fromMedia) trailerCache.current.set(key, fromMedia);
              else {
                getMediaDetailsByID(Number(m.tmdb_id), m.type as 'movie' | 'series').then(d => {
                  const t = d?.trailer || null;
                  const valid = t ? extractYoutubeVideoId(t) || null : null;
                  trailerCache.current.set(key, valid);
                  try { localStorage.setItem(TRAILER_CACHE_KEY, JSON.stringify(Array.from(trailerCache.current.entries()))); } catch {}
                }).catch(() => trailerCache.current.set(key, null));
              }
            });
          }
        } else if (!cancelled && dbMedia && dbMedia.length > 0 && mediaType !== 'kids') {
          const curated = dbMedia
            .filter(m => m && (m.backdrop || m.poster) && m.tmdb_id && BANNER_TMDB_IDS.includes(Number(m.tmdb_id)));
          curated.sort((a, b) => BANNER_TMDB_IDS.indexOf(Number(a.tmdb_id)) - BANNER_TMDB_IDS.indexOf(Number(b.tmdb_id)));
          if (curated.length > 0) setBannerItems(curated);
        }
      } catch (err) {
        console.warn('[HeroBanner] TMDB falhou, usando dbMedia (apenas curados):', err);
        if (!cancelled && dbMedia && dbMedia.length > 0 && mediaType !== 'kids') {
          const curated = dbMedia
            .filter(m => m && (m.backdrop || m.poster) && m.tmdb_id && BANNER_TMDB_IDS.includes(Number(m.tmdb_id)));
          curated.sort((a, b) => BANNER_TMDB_IDS.indexOf(Number(a.tmdb_id)) - BANNER_TMDB_IDS.indexOf(Number(b.tmdb_id)));
          if (curated.length > 0) setBannerItems(curated);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [dbMedia?.length, mediaType, variant]);

  // Transição: default 6s; glass 5s backdrop + 15s trailer
  useEffect(() => {
    if (bannerItems.length <= 0) return;
    if (variant === 'glass') {
      setShowTrailer(false);
      const trailerT = setTimeout(() => setShowTrailer(true), BACKDROP_DURATION);
      const nextT = setTimeout(() => {
        if (bannerItems.length > 1) setCurrentIndex(prev => (prev + 1) % bannerItems.length);
      }, BACKDROP_DURATION + TRAILER_DURATION);
      return () => { clearTimeout(trailerT); clearTimeout(nextT); };
    }
    const t = setTimeout(() => setCurrentIndex(prev => (prev + 1) % bannerItems.length), POSTER_DURATION);
    return () => clearTimeout(t);
  }, [currentIndex, bannerItems.length, variant]);

  // Buscar logo + trailer do TMDB para o item atual
  useEffect(() => {
    const movie = bannerItems[currentIndex];
    if (!movie) { setLogoUrl(null); setTrailerKey(null); return; }

    const cacheKey = `${movie.tmdb_id}_${movie.type}`;

    if (movie.logo_url) setLogoUrl(movie.logo_url);
    else if (logoCache.current.has(cacheKey)) setLogoUrl(logoCache.current.get(cacheKey) || null);
    else setLogoUrl(null);

    // Trailer: override > media > cache > TMDB (sempre ID válido via extractYoutubeVideoId)
    const override = movie.tmdb_id ? TRAILER_OVERRIDES[Number(movie.tmdb_id)] : undefined;
    const rawKey = override || movie.trailer_key || (movie as any).trailer_url;
    const fromMedia = rawKey ? extractYoutubeVideoId(rawKey) : null;
    if (fromMedia) setTrailerKey(fromMedia);
    else if (trailerCache.current.has(cacheKey)) {
      const cached = trailerCache.current.get(cacheKey);
      const validCached = cached ? extractYoutubeVideoId(cached) || null : null;
      setTrailerKey(validCached);
    } else setTrailerKey(null);

    const needsLogo = !movie.logo_url && !logoCache.current.has(cacheKey);
    const needsTrailer = variant === 'glass' && !override && !fromMedia && !trailerCache.current.has(cacheKey);

    if ((needsLogo || needsTrailer) && movie.tmdb_id && Number(movie.tmdb_id) > 0) {
      const tmdbId = Number(movie.tmdb_id);
      const mType = movie.type as 'movie' | 'series';
      getMediaDetailsByID(tmdbId, mType).then(async details => {
        if (!details) return;
        if (needsLogo) {
          let logo = details.logo || null;
          if (!logo) logo = (await getLogo(tmdbId, mType)) || null;
          logoCache.current.set(cacheKey, logo);
          setLogoUrl(prev => prev || logo);
          try { localStorage.setItem(LOGO_CACHE_KEY, JSON.stringify(Array.from(logoCache.current.entries()))); } catch {}
        }
        if (needsTrailer) {
          const trailer = details.trailer || (await getTrailer(tmdbId, mType)) || null;
          const validId = trailer ? extractYoutubeVideoId(trailer) || null : null;
          trailerCache.current.set(cacheKey, validId);
          setTrailerKey(prev => prev || validId);
          try { localStorage.setItem(TRAILER_CACHE_KEY, JSON.stringify(Array.from(trailerCache.current.entries()))); } catch {}
        }
      }).catch(() => {
        if (needsLogo) logoCache.current.set(cacheKey, null);
        if (needsTrailer) trailerCache.current.set(cacheKey, null);
      });
    }
  }, [currentIndex, bannerItems, variant]);

  useEffect(() => {
    const movie = bannerItems[currentIndex];
    const url = movie?.backdrop || movie?.poster || '';
    if (url && onBackdropChange) onBackdropChange(url);
  }, [bannerItems, currentIndex, onBackdropChange]);

  if (loading || bannerItems.length === 0) {
    return (
      <div className="h-[calc(85vh+1cm)] bg-[#080808] animate-pulse flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-[#c41a1a] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const movie = bannerItems[currentIndex];
  const backdropUrl = movie.backdrop || movie.poster || '';

  const handleClick = () => {
    playSelectSound();
    if (onSelectMedia) onSelectMedia(movie);
    else if (onPlayMedia) onPlayMedia(movie);
  };

  const indicatorDuration = variant === 'glass' ? (BACKDROP_DURATION + TRAILER_DURATION) / 1000 : POSTER_DURATION / 1000;

  return (
    <div className="absolute top-0 left-0 right-0 w-full h-full overflow-hidden z-0">
      {/* Banner responsivo: preenche tela inteira, adaptável a TVBox (16:9) e mobile */}
      <div className="relative h-full w-full overflow-hidden bg-black group" style={{ minHeight: '100%' }}>
        <AnimatePresence mode="wait">
          <motion.div
            key={`banner-${movie.id}-${currentIndex}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: variant === 'glass' ? 0.8 : 0.5, ease: 'easeInOut' }}
            className={`absolute inset-0 ${variant === 'default' ? 'cursor-pointer' : ''}`}
            onClick={variant === 'default' ? handleClick : undefined}
            onKeyDown={variant === 'default' ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleClick(); } } : undefined}
            role={variant === 'default' ? 'button' : undefined}
            tabIndex={variant === 'default' ? 0 : undefined}
            aria-label={variant === 'default' ? `Ver detalhes de ${movie.title}` : undefined}
          >
            {/* Imagem de fundo */}
            <div className="absolute inset-0 w-full h-full">
              <img
                src={backdropUrl}
                alt={movie.title}
                className="w-full h-full object-cover object-top object-left"
                loading="eager"
              />
            </div>

            {/* Trailer — preenche o banner total, responsivo (sem centralização) */}
            {variant === 'glass' && showTrailer && trailerKey && extractYoutubeVideoId(trailerKey) && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 1.2 }}
                className="absolute inset-0 z-10 overflow-hidden"
              >
                <iframe
                  title={`Trailer ${movie.title}`}
                  className="absolute pointer-events-none"
                  style={{
                    /* Preenche 100% do banner mantendo aspect ratio 16:9 sem barras pretas */
                    width: 'max(100vw, 177.78vh)',
                    height: 'max(100vh, 56.25vw)',
                    top: '50%',
                    left: '50%',
                    transform: 'translate(-50%, -50%)',
                  }}
                  src={`https://www.youtube.com/embed/${extractYoutubeVideoId(trailerKey)!}?autoplay=1&mute=1&controls=0&showinfo=0&rel=0&loop=1&playlist=${extractYoutubeVideoId(trailerKey)!}&modestbranding=1&iv_load_policy=3&disablekb=1`}
                  frameBorder="0"
                  allow="autoplay; encrypted-media"
                />
                <div className="absolute inset-0 bg-black/30" />
              </motion.div>
            )}

            {/* Gradientes laterais e superiores */}
            <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/40 to-transparent z-20" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent z-20" />
            {/* Efeito esfumaçado canto esquerdo — paleta REDx (#0B0618, #140A2E, #2A1158, #4C1D95, #6D28D9) por trás da logo e botões */}
            <div
              className="absolute inset-0 w-[55%] h-full z-20 pointer-events-none"
              style={{
                background: 'radial-gradient(ellipse 140% 180% at 0% 85%, rgba(109,40,217,0.55) 0%, rgba(77,29,149,0.4) 20%, rgba(42,17,88,0.28) 40%, rgba(20,10,46,0.15) 60%, rgba(11,6,24,0.08) 75%, transparent 95%)',
              }}
            />
            {/* Efeito esfumaçado na borda inferior — transição suave para o background (#090912) */}
            <div
              className="absolute bottom-0 left-0 right-0 z-20 pointer-events-none"
              style={{
                height: '50%',
                background: 'linear-gradient(to top, rgba(9,9,18,0.98) 0%, rgba(9,9,18,0.75) 25%, rgba(9,9,18,0.4) 50%, transparent 100%)',
              }}
            />

            {variant === 'glass' ? (
              /* Card de vidro — alinhado ao menu Início (px-12 + logo + gap-4) */
              <motion.div
                initial={{ y: 40, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                className="absolute bottom-[calc(14%-1cm)] left-0 z-30 pl-12 md:pl-[9rem]"
              >
                <div className="w-[281px] max-w-[66.5vw]">
                <div
                  className="rounded-2xl border border-white/[0.12] p-4 flex flex-col items-start gap-2 min-h-[176px]"
                  style={{
                    background: 'linear-gradient(135deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.06) 100%)',
                    boxShadow: '0 8px 32px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.1)',
                  }}
                >
                  {/* 1. Logo no topo */}
                  <motion.div
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: 0.2, duration: 0.7 }}
                    className="flex flex-col items-start w-full"
                  >
                    {logoUrl ? (
                      <img
                        src={logoUrl}
                        alt={movie.title}
                        className="max-h-[40px] max-w-[222px] w-auto object-contain object-left drop-shadow-[0_2px_8px_rgba(0,0,0,0.7)]"
                      />
                    ) : (
                      <h2 className="text-sm font-black text-white drop-shadow-2xl leading-tight tracking-wide uppercase text-left">
                        {movie.title}
                      </h2>
                    )}
                  </motion.div>
                  {/* 2. Release / sinopse embaixo da logo — metade do tamanho */}
                  <p className="text-[8px] text-white/85 leading-snug line-clamp-3 text-left w-full">
                    {movie.description || 'Sem descrição.'}
                  </p>
                  {/* 3. Botões embaixo — mesma altura e largura */}
                  <motion.div
                    initial={{ y: 10, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ delay: 0.3, duration: 0.6 }}
                    className="grid grid-cols-2 gap-1.5 w-full"
                  >
                    <button
                      tabIndex={0}
                      className="flex items-center justify-center gap-1.5 h-8 rounded-lg font-bold text-xs text-white
                        hover:bg-white/[0.18] hover:scale-[1.02] active:scale-95
                        transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-white/35
                        bg-white/[0.14] border border-white/[0.18]"
                      style={{
                        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.1), 0 2px 12px rgba(0,0,0,0.15)',
                      }}
                      onClick={() => { playSelectSound(); onPlayMedia ? onPlayMedia(movie) : onSelectMedia(movie); }}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); playSelectSound(); onPlayMedia ? onPlayMedia(movie) : onSelectMedia(movie); } }}
                    >
                      <Play size={12} fill="currentColor" /> Assistir
                    </button>
                    <button
                      tabIndex={0}
                      className="flex items-center justify-center gap-1.5 h-8 rounded-lg font-bold text-xs
                        bg-white/[0.12] border border-white/[0.2] text-white
                        hover:bg-white/[0.2] hover:scale-[1.02] active:scale-95
                        transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-white/35"
                      onClick={() => { playSelectSound(); onSelectMedia(movie); }}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); playSelectSound(); onSelectMedia(movie); } }}
                    >
                      <Info size={12} strokeWidth={2} /> Mais informações
                    </button>
                  </motion.div>
                </div>
                </div>
              </motion.div>
            ) : (
              /* Logo + Release — variant default */
              <motion.div
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                className="absolute bottom-12 left-12 z-20 flex flex-col gap-2 max-w-[280px]"
              >
                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt={movie.title}
                    className="max-h-[48px] max-w-[220px] w-auto object-contain drop-shadow-[0_2px_16px_rgba(0,0,0,0.8)]"
                  />
                ) : (
                  <h2 className="text-2xl font-black text-white drop-shadow-2xl leading-tight tracking-wide uppercase">
                    {movie.title}
                  </h2>
                )}
              </motion.div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Indicadores */}
        <div className="absolute bottom-6 right-12 flex gap-2 z-30">
          {bannerItems.map((_, idx) => (
            <button
              key={idx}
              onClick={() => { if (variant === 'glass') setShowTrailer(false); setCurrentIndex(idx); }}
              aria-label={`Slide ${idx + 1}`}
              className={`h-1 rounded-full transition-all duration-500 cursor-pointer ${idx === currentIndex ? 'w-8 bg-white' : 'w-1.5 bg-white/30'}`}
            >
              {idx === currentIndex && (
                <div
                  className="h-full rounded-full bg-[#E50914]"
                  style={{ animation: `banner-progress ${indicatorDuration}s linear forwards` }}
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
