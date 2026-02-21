
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Media } from '../types';
import { Play, Info, Plus, Clock } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import MediaRow from '../components/MediaRow';
import { playSelectSound } from '../utils/soundEffects';
import { getAllMovies, getAllSeries } from '../services/supabaseService';
import { getMediaDetailsByID } from '../services/tmdb';

interface KidsProps {
  movies: Media[];
  series?: Media[];
  onSelectMedia: (media: Media) => void;
  onPlayMedia?: (media: Media) => void;
}

// ─── Floating decorative elements ────────────────────────────────
const FloatingElement: React.FC<{ emoji: string; style: React.CSSProperties; delay: number }> = ({ emoji, style, delay }) => (
  <motion.div
    className="absolute text-2xl md:text-3xl pointer-events-none select-none z-0"
    style={style}
    animate={{
      y: [0, -15, 0, 12, 0],
      rotate: [0, 10, -8, 5, 0],
      scale: [1, 1.1, 0.95, 1.05, 1],
    }}
    transition={{ duration: 6 + delay, repeat: Infinity, ease: 'easeInOut', delay }}
  >
    {emoji}
  </motion.div>
);

const floatingItems = [
  { emoji: '⭐', style: { top: '5%', left: '3%' }, delay: 0 },
  { emoji: '🫧', style: { top: '12%', right: '8%' }, delay: 1.5 },
  { emoji: '⭐', style: { top: '25%', right: '3%' }, delay: 0.8 },
  { emoji: '🫧', style: { top: '40%', left: '5%' }, delay: 2.2 },
  { emoji: '⭐', style: { top: '55%', right: '6%' }, delay: 1.2 },
  { emoji: '🫧', style: { top: '65%', left: '8%' }, delay: 3.0 },
  { emoji: '⭐', style: { top: '78%', right: '4%' }, delay: 0.5 },
  { emoji: '🫧', style: { top: '85%', left: '2%' }, delay: 2.0 },
  { emoji: '✨', style: { top: '15%', left: '45%' }, delay: 1.0 },
  { emoji: '✨', style: { top: '70%', right: '15%' }, delay: 2.5 },
];

// ─── Main Kids Page ──────────────────────────────────────────────
const Kids: React.FC<KidsProps> = ({ movies, series = [], onSelectMedia, onPlayMedia }) => {
  const [heroIndex, setHeroIndex] = useState(0);

  // Combinar filmes e séries
  const [localMovies, setLocalMovies] = useState<Media[] | null>(null);
  const [localSeries, setLocalSeries] = useState<Media[] | null>(null);

  useEffect(() => {
    if ((movies?.length || 0) === 0 && localMovies === null) {
      (async () => {
        try {
          const db = await getAllMovies();
          setLocalMovies(db.map(m => ({ ...m, type: 'movie' } as Media)));
        } catch (e) {
          console.error('Kids fallback getAllMovies failed', e);
          setLocalMovies([]);
        }
      })();
    }
    if ((series?.length || 0) === 0 && localSeries === null) {
      (async () => {
        try {
          const db = await getAllSeries();
          setLocalSeries(db.map(s => ({ ...s, type: 'series' } as Media)));
        } catch (e) {
          console.error('Kids fallback getAllSeries failed', e);
          setLocalSeries([]);
        }
      })();
    }
  }, [movies, series, localMovies, localSeries]);

  const allContent = useMemo(() => [...(movies && movies.length > 0 ? movies : (localMovies || [])), ...(series && series.length > 0 ? series : (localSeries || []))], [movies, series, localMovies, localSeries]);

  // Filtrar conteúdo kids-friendly (animação, família, comédia, aventura, fantasia, infantil)
  const kidsGenres = useMemo(() => ['Animação', 'Animation', 'Família', 'Family', 'Comédia', 'Comedy', 'Kids', 'Aventura', 'Adventure', 'Fantasia', 'Fantasy', 'Infantil'], []);

  const kidsContent = useMemo(() => {
    const filtered = allContent.filter(m => {
      if (!m.genre || !Array.isArray(m.genre)) return false;
      return m.genre.some(g => kidsGenres.some(kg => g.toLowerCase().includes(kg.toLowerCase())));
    });
    return filtered.length > 0 ? filtered : allContent.slice(0, 50);
  }, [allContent, kidsGenres]);

  const kidsMovies = useMemo(() => kidsContent.filter(m => m.type === 'movie'), [kidsContent]);
  const kidsSeries = useMemo(() => kidsContent.filter(m => m.type === 'series'), [kidsContent]);
  const animations = useMemo(() => kidsContent.filter(m => m.genre?.some(g => g.toLowerCase().includes('anim'))), [kidsContent]);
  const adventure = useMemo(() => kidsContent.filter(m => m.genre?.some(g => g.toLowerCase().includes('avent') || g.toLowerCase().includes('adventure'))), [kidsContent]);
  const family = useMemo(() => kidsContent.filter(m => m.genre?.some(g => g.toLowerCase().includes('famíl') || g.toLowerCase().includes('family'))), [kidsContent]);

  // Hero items — apenas animações com backdrop (mesmo conteúdo de "Animações Incríveis")
  const heroItems = useMemo(() => {
    const items = animations.filter(m => m.backdrop && m.poster);
    return items.slice(0, 8);
  }, [animations]);

  // ═══ Logo + Trailer do TMDB ═══
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [trailerKey, setTrailerKey] = useState<string | null>(null);
  const [showTrailer, setShowTrailer] = useState(false);
  const logoCache = useRef<Map<string, string | null>>(new Map());
  const trailerCache = useRef<Map<string, string | null>>(new Map());

  const BACKDROP_DURATION = 5000;
  const TRAILER_DURATION = 15000;

  // Fluxo: 5s backdrop → trailer fade-in → 15s → próximo
  useEffect(() => {
    if (heroItems.length === 0) return;
    setShowTrailer(false);

    const trailerTimer = setTimeout(() => setShowTrailer(true), BACKDROP_DURATION);
    const nextTimer = setTimeout(() => {
      if (heroItems.length > 1) {
        setHeroIndex(prev => (prev + 1) % heroItems.length);
      }
    }, BACKDROP_DURATION + TRAILER_DURATION);

    return () => { clearTimeout(trailerTimer); clearTimeout(nextTimer); };
  }, [heroIndex, heroItems.length]);

  // Buscar logo + trailer do TMDB
  useEffect(() => {
    const movie = heroItems[heroIndex];
    if (!movie) { setLogoUrl(null); setTrailerKey(null); return; }

    const cacheKey = `${movie.tmdb_id}_${movie.type}`;

    // Logo
    if (movie.logo_url) { setLogoUrl(movie.logo_url); }
    else if (logoCache.current.has(cacheKey)) { setLogoUrl(logoCache.current.get(cacheKey) || null); }
    else { setLogoUrl(null); }

    // Trailer
    if (movie.trailer_key) { setTrailerKey(movie.trailer_key); }
    else if (trailerCache.current.has(cacheKey)) { setTrailerKey(trailerCache.current.get(cacheKey) || null); }
    else { setTrailerKey(null); }

    const needsLogo = !movie.logo_url && !logoCache.current.has(cacheKey);
    const needsTrailer = !movie.trailer_key && !trailerCache.current.has(cacheKey);

    if ((needsLogo || needsTrailer) && movie.tmdb_id && Number(movie.tmdb_id) > 0) {
      getMediaDetailsByID(Number(movie.tmdb_id), movie.type).then(details => {
        if (!details) return;
        if (needsLogo) { logoCache.current.set(cacheKey, details.logo || null); setLogoUrl(prev => prev || details.logo || null); }
        if (needsTrailer) { trailerCache.current.set(cacheKey, details.trailer || null); setTrailerKey(prev => prev || details.trailer || null); }
      }).catch(() => {
        if (needsLogo) logoCache.current.set(cacheKey, null);
        if (needsTrailer) trailerCache.current.set(cacheKey, null);
      });
    }
  }, [heroIndex, heroItems]);

  const heroMovie = heroItems[heroIndex];
  const heroBackdropUrl = heroMovie?.backdrop || heroMovie?.poster || '';

  const handleSelect = useCallback((m: Media) => onSelectMedia(m), [onSelectMedia]);

  return (
    <div className="relative w-full min-h-screen overflow-hidden">
      {/* ═══ FUNDO: backdrop do banner com 60% blur ═══ */}
      {heroBackdropUrl ? (
        <div className="fixed inset-0 z-0 transition-opacity duration-700">
          <img
            src={heroBackdropUrl}
            alt=""
            className="w-full h-full object-cover"
            style={{
              filter: 'blur(60px) brightness(0.4)',
              transform: 'scale(1.15)',
            }}
          />
          <div className="absolute inset-0 bg-black/50" />
        </div>
      ) : (
        <>
          <div className="fixed inset-0 z-0"
            style={{
              background: 'linear-gradient(135deg, #e879a8 0%, #a78bfa 20%, #7dd3fc 40%, #86efac 60%, #fcd34d 80%, #f9a8d4 100%)',
            }}
          />
          <div className="fixed inset-0 z-0 bg-black/10" />
        </>
      )}

      {/* ═══ ELEMENTOS FLUTUANTES ═══ */}
      {floatingItems.map((item, i) => (
        <FloatingElement key={i} {...item} />
      ))}

      {/* ═══ CONTEÚDO ═══ */}
      <div className="relative z-10 w-full pb-24">

        {/* ─── HERO BANNER KIDS — Glass Card visionOS + Trailer ─── */}
        {heroMovie && (
          <div className="relative w-full h-[85vh] overflow-hidden">
            <AnimatePresence mode="wait">
              <motion.div
                key={`kids-banner-${heroMovie.id}-${heroIndex}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.8 }}
                className="absolute inset-0"
              >
                {/* Backdrop — mesma lógica Home: object-top object-left */}
                <div className="absolute inset-0 w-full h-full">
                  <img
                    src={heroMovie.backdrop || heroMovie.poster}
                    alt={heroMovie.title}
                    className="w-full h-full object-cover object-top object-left"
                    loading="eager"
                  />
                </div>

                {/* Trailer YouTube (aparece após 5s) — mesma lógica Home: top-0 */}
                {showTrailer && trailerKey && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 1.2 }}
                    className="absolute inset-0 z-10 overflow-hidden"
                  >
                    <iframe
                      title={`Trailer ${heroMovie.title}`}
                      className="absolute top-0 left-1/2 -translate-x-1/2 w-[177.78vh] h-[56.25vw] min-w-full min-h-full pointer-events-none"
                      src={`https://www.youtube.com/embed/${trailerKey}?autoplay=1&mute=1&controls=0&showinfo=0&rel=0&loop=1&playlist=${trailerKey}&modestbranding=1&iv_load_policy=3&disablekb=1`}
                      frameBorder="0"
                      allow="autoplay; encrypted-media"
                    />
                    <div className="absolute inset-0 bg-black/30" />
                  </motion.div>
                )}

                {/* Gradientes */}
                <div className="absolute inset-0 bg-linear-to-r from-black/80 via-black/40 to-transparent z-20" />
                <div className="absolute inset-0 bg-linear-to-t from-black via-transparent to-transparent z-20" />

                {/* ═══ CARD GLASS — mesma lógica Home: sem release, botão vidro, mesma posição ═══ */}
                <motion.div
                  initial={{ y: 40, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute bottom-[calc(14%-1cm)] left-12 z-30 w-[304px] max-w-[72vw]"
                >
                  <div
                    className="rounded-3xl border border-white/[0.12] p-5 flex flex-col items-center text-center gap-3"
                    style={{
                      background: 'linear-gradient(135deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.03) 100%)',
                      backdropFilter: 'blur(40px) saturate(1.6)',
                      WebkitBackdropFilter: 'blur(40px) saturate(1.6)',
                      boxShadow: '0 8px 32px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.1)',
                    }}
                  >
                    {/* Logo ou Título — sem release */}
                    <motion.div
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ delay: 0.2, duration: 0.7 }}
                      className="w-full flex flex-col items-center gap-1"
                    >
                      {logoUrl ? (
                        <img
                          src={logoUrl}
                          alt={heroMovie.title}
                          className="max-h-[35px] max-w-[160px] w-auto object-contain drop-shadow-[0_2px_12px_rgba(0,0,0,0.7)]"
                        />
                      ) : (
                        <h2 className="text-lg font-black text-white drop-shadow-2xl leading-tight tracking-wide uppercase">
                          {heroMovie.title}
                        </h2>
                      )}
                    </motion.div>

                    {/* Botões vidro — Assistir + Plus + Clock + Info (igual Home) */}
                    <motion.div
                      initial={{ y: 10, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={{ delay: 0.5, duration: 0.6 }}
                      className="flex items-center gap-3 w-full mt-1"
                      data-nav-row={0}
                    >
                      <button
                        tabIndex={0}
                        data-nav-item
                        data-nav-col={0}
                        className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl font-bold text-xs
                          bg-white/[0.08] border border-white/[0.15] backdrop-blur-md text-white
                          hover:bg-white/[0.15] hover:border-white/[0.25] hover:scale-[1.02] active:scale-95
                          transition-all duration-200 outline-none
                          focus-visible:ring-2 focus-visible:ring-white/35 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
                        onClick={() => {
                          playSelectSound();
                          onPlayMedia ? onPlayMedia(heroMovie) : onSelectMedia(heroMovie);
                        }}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); playSelectSound(); onPlayMedia ? onPlayMedia(heroMovie) : onSelectMedia(heroMovie); } }}
                      >
                        <Play size={16} fill="currentColor" /> Assistir
                      </button>

                      <button
                        tabIndex={0}
                        data-nav-item
                        data-nav-col={1}
                        className="w-9 h-9 flex items-center justify-center rounded-full
                          bg-black/70 text-white border border-white/20
                          hover:bg-black/90 hover:scale-110 active:scale-95
                          transition-all duration-200 outline-none
                          focus-visible:ring-2 focus-visible:ring-white focus-visible:scale-110"
                        title="Minha Lista"
                        onClick={() => { playSelectSound(); }}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); playSelectSound(); } }}
                      >
                        <Plus size={15} strokeWidth={2.5} />
                      </button>

                      <button
                        tabIndex={0}
                        data-nav-item
                        data-nav-col={2}
                        className="w-9 h-9 flex items-center justify-center rounded-full
                          bg-black/70 text-white border border-white/20
                          hover:bg-black/90 hover:scale-110 active:scale-95
                          transition-all duration-200 outline-none
                          focus-visible:ring-2 focus-visible:ring-white focus-visible:scale-110"
                        title="Assistir Depois"
                        onClick={() => { playSelectSound(); }}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); playSelectSound(); } }}
                      >
                        <Clock size={15} strokeWidth={2} />
                      </button>

                      <button
                        tabIndex={0}
                        data-nav-item
                        data-nav-col={3}
                        className="w-9 h-9 flex items-center justify-center rounded-full
                          bg-black/70 text-white border border-white/20
                          hover:bg-black/90 hover:scale-110 active:scale-95
                          transition-all duration-200 outline-none
                          focus-visible:ring-2 focus-visible:ring-white focus-visible:scale-110"
                        title="Detalhes"
                        onClick={() => { playSelectSound(); onSelectMedia(heroMovie); }}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); playSelectSound(); onSelectMedia(heroMovie); } }}
                      >
                        <Info size={15} strokeWidth={2} />
                      </button>
                    </motion.div>
                  </div>
                </motion.div>
              </motion.div>
            </AnimatePresence>

            {/* Indicadores com progresso */}
            {heroItems.length > 1 && (
              <div className="absolute bottom-6 right-12 flex gap-2 z-30">
                {heroItems.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => { setShowTrailer(false); setHeroIndex(idx); }}
                    aria-label={`Slide ${idx + 1}`}
                    className={`h-1 rounded-full transition-all duration-500 cursor-pointer ${idx === heroIndex ? 'w-8 bg-white' : 'w-1.5 bg-white/30'}`}
                  >
                    {idx === heroIndex && (
                      <div
                        className="h-full rounded-full bg-[#E50914]"
                        style={{ animation: `banner-progress ${(BACKDROP_DURATION + TRAILER_DURATION) / 1000}s linear forwards` }}
                      />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ─── CONTENT ROWS (mesmo componente MediaRow do site) ─── */}
        <div className="space-y-4">
          {kidsContent.length > 0 && (
            <MediaRow
              title="🌟 Populares no Kids"
              items={kidsContent.slice(0, 20)}
              onSelect={handleSelect}
              onPlay={onPlayMedia}
              rowIndex={1}
            />
          )}

          {animations.length > 0 && (
            <MediaRow
              title="🎨 Animações Incríveis"
              items={animations.slice(0, 20)}
              onSelect={handleSelect}
              onPlay={onPlayMedia}
              rowIndex={2}
            />
          )}

          {adventure.length > 0 && (
            <MediaRow
              title="🗺️ Aventuras Mágicas"
              items={adventure.slice(0, 20)}
              onSelect={handleSelect}
              onPlay={onPlayMedia}
              rowIndex={3}
            />
          )}

          {family.length > 0 && (
            <MediaRow
              title="👨‍👩‍👧‍👦 Para Toda Família"
              items={family.slice(0, 20)}
              onSelect={handleSelect}
              onPlay={onPlayMedia}
              rowIndex={4}
            />
          )}

          {kidsSeries.length > 0 && (
            <MediaRow
              title="📺 Séries para Crianças"
              items={kidsSeries.slice(0, 20)}
              onSelect={handleSelect}
              onPlay={onPlayMedia}
              rowIndex={5}
            />
          )}

          {kidsMovies.length > 0 && (
            <MediaRow
              title="🎬 Filmes Infantis"
              items={kidsMovies.slice(0, 20)}
              onSelect={handleSelect}
              onPlay={onPlayMedia}
              rowIndex={6}
            />
          )}

          {kidsContent.length > 36 && (
            <MediaRow
              title="🌈 Mais para Explorar"
              items={kidsContent.slice(36, 56)}
              onSelect={handleSelect}
              onPlay={onPlayMedia}
              rowIndex={7}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default React.memo(Kids);
