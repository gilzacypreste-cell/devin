import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Media, CastMember, Episode, Season } from '../types';
import {
  fetchSeriesDetail,
  fetchMovieDetail,
  fetchSeriesCredits,
  fetchSeasonEpisodes,
  fetchSeriesProviders,
  getImageUrl,
  getLogo,
  getTrailer,
  getMediaDetailsByID,
} from '../services/tmdb';
import { tmdbSync } from '../services/tmdbSync';
import {
  getSeriesByTmdbId,
  getSeasons as getDBSeasons,
  getEpisodes as getDBEpisodes,
} from '../services/supabaseService';
import { userService } from '../services/userService';
import { playSelectSound, playBackSound, playNavigateSound } from '../utils/soundEffects';
import { extractYoutubeVideoId } from '../utils/youtubeUtils';
import { useSpatialNav } from '../hooks/useSpatialNavigation';
import {
  Play,
  ArrowLeft,
  Plus,
  Check,
  Clock,
  Star,
  Film,
  Tv,
  Users,
  ChevronDown,
  X,
  Globe,
  Building2,
  MapPin,
  Languages,
  DollarSign,
  ExternalLink,
} from 'lucide-react';

interface DetailsProps {
  media: Media;
  onPlay: () => void;
  onBack: () => void;
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */
const formatCurrency = (n: number) => {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  return `$${n}`;
};

/* ------------------------------------------------------------------ */
/*  Vision Pro / visionOS Glass Helpers                                 */
/* ------------------------------------------------------------------ */
const visionGlass = (opacity = 0.05, blur = 50.0) => ({
  background: `rgba(255, 255, 255, ${opacity})`,
  backdropFilter: `blur(${blur}px)`,
  WebkitBackdropFilter: `blur(${blur}px)`,
  border: '1px solid rgba(255, 255, 255, 0.1)',
  boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
});

/** Vision Pro: container único em cápsula com vidro fosco */
const visionProCapsule = {
  background: 'rgba(255, 255, 255, 0.07)',
  backdropFilter: 'blur(60px) saturate(1.4)',
  WebkitBackdropFilter: 'blur(60px) saturate(1.4)',
  border: '1px solid rgba(255, 255, 255, 0.12)',
  boxShadow: '0 8px 32px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.1)',
};

/** Vidro roxo: Assistir — roxo profundo com borda luminosa (paleta REDx) */
const glassyPurpleAssistir = {
  background: 'linear-gradient(135deg, rgba(77,29,149,0.95) 0%, rgba(109,40,217,0.9) 50%, rgba(139,92,246,0.85) 100%)',
  border: '1px solid rgba(167,139,250,0.9)',
  boxShadow: '0 0 16px rgba(109,40,217,0.4), inset 0 1px 0 rgba(255,255,255,0.2), 0 2px 12px rgba(0,0,0,0.2)',
};

/** Vision Pro: botões secundários circulares — vidro fosco translúcido */
const visionProSecondary = {
  background: 'rgba(255, 255, 255, 0.06)',
  backdropFilter: 'blur(50px)',
  WebkitBackdropFilter: 'blur(50px)',
  border: '1px solid rgba(255, 255, 255, 0.12)',
  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08)',
};

const Details: React.FC<DetailsProps> = ({ media, onPlay, onBack }) => {
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;
  const { setPosition, setCircularV, setCircularH, focusedRow } = useSpatialNav();

  // TV Box: wrap vertical e horizontal para setas funcionarem em todas as direções
  useEffect(() => {
    setCircularV(true);
    setCircularH(true);
    return () => {
      setCircularV(false);
      setCircularH(false);
    };
  }, [setCircularV, setCircularH]);

  // TV Box: sinalizar para __dispatchTVKey__ enviar Back e setas ao window (como LiveTV)
  useEffect(() => {
    (window as any).__detailsActive = true;
    return () => { (window as any).__detailsActive = false; };
  }, []);

  const handleBackClick = useCallback(() => {
    // TV Box: garantir que o app NÃO feche ao voltar (MainActivity verifica __canExitApp após 200ms)
    (window as any).__canExitApp = false;
    playBackSound();
    // Prioridade: prop onBack (sempre chamar) > global > evento customizado
    if (typeof onBackRef.current === 'function') {
      onBackRef.current();
      return;
    }
    const goBack = (window as any).__redxBackFromDetails;
    if (typeof goBack === 'function') {
      goBack();
      return;
    }
    window.dispatchEvent(new CustomEvent('redx-details-back'));
  }, []);

  /* ───── state ───── */
  const [detail, setDetail] = useState<any>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(media.logo_url || null);
  const [cast, setCast] = useState<CastMember[]>([]);
  const [trailerKey, setTrailerKey] = useState<string | null>(null);
  const [showTrailer, setShowTrailer] = useState(false);

  // Series-specific
  const [seasons, setSeasons] = useState<Season[]>([]);
  const [selectedSeason, setSelectedSeason] = useState(1);
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [seasonDropdown, setSeasonDropdown] = useState(false);
  const [dbSeasons, setDbSeasons] = useState<any[]>([]);

  // Library
  const [inWatchlist, setInWatchlist] = useState(false);
  const [inWatchLater, setInWatchLater] = useState(false);

  const [loading, setLoading] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);
  const isSeries = media.type === 'series';
  const tmdbId = media.tmdb_id ? Number(media.tmdb_id) : 0;

  /* ───── initial data fetch ───── */
  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        if (tmdbId) {
          // Com tmdb_id: busca detalhes TMDB e logo (prioridade: getLogo > getMediaDetailsByID > media.logo_url)
          const [det, cred, prov, logo, trailer, enriched] = await Promise.all([
            isSeries ? fetchSeriesDetail(tmdbId) : fetchMovieDetail(tmdbId),
            fetchSeriesCredits(tmdbId, isSeries ? 'series' : 'movie'),
            fetchSeriesProviders(tmdbId, isSeries ? 'series' : 'movie'),
            getLogo(tmdbId, isSeries ? 'series' : 'movie'),
            getTrailer(tmdbId, isSeries ? 'series' : 'movie'),
            getMediaDetailsByID(tmdbId, isSeries ? 'series' : 'movie'),
          ]);
          setDetail(det);
          setCast(cred.cast?.slice(0, 12) || []);
          setLogoUrl(logo || enriched?.logo || media.logo_url || null);
          const rawTrailer = trailer || media.trailer_key || enriched?.trailer;
          setTrailerKey(rawTrailer ? (extractYoutubeVideoId(rawTrailer) || null) : null);

          if (isSeries && det?.seasons) {
            const realSeasons = det.seasons.filter((s: any) => s.season_number > 0);
            setSeasons(realSeasons);
            if (realSeasons.length > 0) setSelectedSeason(realSeasons[0].season_number);
          }

          if (isSeries) {
            const dbSeries = await getSeriesByTmdbId(tmdbId);
            if (dbSeries) {
              const dbS = await getDBSeasons(dbSeries.id);
              setDbSeasons(dbS);
            }
          }
        } else {
          // Sem tmdb_id: usa tmdbSync para enriquecer via busca por título no TMDB
          const type = isSeries ? 'tv' : 'movie';
          const fixed = await tmdbSync.getOrFixDetails(media, type);
          if (fixed) {
            const path = fixed.backdrop?.includes('/original/')
              ? '/' + fixed.backdrop.split('/original/')[1]
              : undefined;
            setDetail({
              overview: fixed.description,
              vote_average: fixed.rating ? parseFloat(fixed.rating) : undefined,
              backdrop_path: path,
            });
            setLogoUrl(fixed.logo || media.logo_url || null);
            const rawT = fixed.trailer || media.trailer_key;
            setTrailerKey(rawT ? (extractYoutubeVideoId(rawT) || null) : null);
          } else {
            setLogoUrl(media.logo_url || null);
          }
        }

        const id = media.tmdb_id || media.id;
        if (id) {
          userService.checkStatus(id).then(s => {
            setInWatchlist(s.inWatchlist);
            setInWatchLater(s.inWatchLater);
          }).catch(() => { });
        }
      } catch (err) {
        console.error('Details load error:', err);
        setLogoUrl(media.logo_url || null);
      } finally {
        setLoading(false);
      }
    };
    load();
    scrollRef.current?.scrollTo({ top: 0 });
  }, [tmdbId, isSeries, media.id, media.tmdb_id, media.trailer_key, media.logo_url]);

  /* ───── episode fetch on season change ───── */
  useEffect(() => {
    if (!isSeries || !tmdbId || selectedSeason < 1) return;
    fetchSeasonEpisodes(tmdbId, selectedSeason).then(async eps => {
      // Merge DB stream_urls
      const dbSeason = dbSeasons.find((s: any) => s.season_number === selectedSeason);
      if (dbSeason) {
        try {
          const dbEps = await getDBEpisodes(dbSeason.id);
          eps = eps.map(ep => {
            const match = dbEps.find(d => d.episode_number === ep.episode_number);
            return match ? { ...ep, stream_url: match.stream_url } : ep;
          });
        } catch { }
      }
      setEpisodes(eps);
    }).catch(() => setEpisodes([]));
  }, [selectedSeason, tmdbId, isSeries, dbSeasons]);

  /* ───── library toggles ───── */
  const toggleWatchlist = useCallback(async () => {
    const id = media.tmdb_id || media.id;
    console.log('[Details] Toggle Watchlist:', id);
    if (!id) return;
    setInWatchlist(p => !p);
    try {
      const r = await userService.toggleLibraryItem(id, isSeries ? 'tv' : 'movie', 'watchlist');
      console.log('[Details] Watchlist result:', r);
      if (r === 'auth_required' || r === 'unavailable') setInWatchlist(p => !p);
    } catch (e) { console.error(e); setInWatchlist(p => !p); }
  }, [media, isSeries]);

  const toggleWatchLater = useCallback(async () => {
    const id = media.tmdb_id || media.id;
    console.log('[Details] Toggle Watch Later:', id);
    if (!id) return;
    setInWatchLater(p => !p);
    try {
      const r = await userService.toggleLibraryItem(id, isSeries ? 'tv' : 'movie', 'watch_later');
      console.log('[Details] WatchLater result:', r);
      if (r === 'auth_required' || r === 'unavailable') setInWatchLater(p => !p);
    } catch (e) { console.error(e); setInWatchLater(p => !p); }
  }, [media, isSeries]);

  /* ───── computed ───── */
  const backdropUrl = useMemo(() => {
    if (detail?.backdrop_path) return getImageUrl(detail.backdrop_path, 'original');
    return media.backdrop || media.poster || '';
  }, [detail, media]);

  const title = detail?.name || detail?.title || media.title;
  const overview = detail?.overview || media.description || '';
  const year = detail?.first_air_date?.slice(0, 4) || detail?.release_date?.slice(0, 4) || media.year;
  const rating = detail?.vote_average ? Number(detail.vote_average).toFixed(1) : null;
  const genres = detail?.genres?.map((g: any) => g.name) || media.genre || [];
  const runtime = detail?.runtime ? `${Math.floor(detail.runtime / 60)}h ${detail.runtime % 60}m` : media.duration;
  const tagline = detail?.tagline || '';
  const originalTitle = detail?.original_title || detail?.original_name || '';
  const status = detail?.status || '';
  const productionCompanies = detail?.production_companies || [];
  const productionCountries = detail?.production_countries || [];
  const spokenLanguages = detail?.spoken_languages || [];
  const budget = detail?.budget ? formatCurrency(detail.budget) : null;
  const revenue = detail?.revenue ? formatCurrency(detail.revenue) : null;
  const imdbId = detail?.imdb_id || '';
  const voteCount = detail?.vote_count ?? 0;
  const homepage = detail?.homepage || '';
  const popularity = detail?.popularity ? Math.round(detail.popularity) : null;
  const numberOfEpisodes = detail?.number_of_episodes || 0;
  const releaseDate = detail?.release_date || detail?.first_air_date || '';
  const lastAirDate = detail?.last_air_date || '';

  /* ───── keyboard ───── (Escape/Back, ArrowUp/Down/Left/Right para TV Box) — capture para rodar antes do spatial nav */
  // Track total navigable rows (0=back, 1=action buttons, 2+=episodes/seasons)
  const totalNavRows = useMemo(() => {
    let rows = 2; // row 0 = back button, row 1 = action buttons
    if (isSeries && episodes.length > 0) rows += episodes.length; // episode rows
    return rows;
  }, [isSeries, episodes.length]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Back/Escape — voltar (ou fechar trailer/dropdown)
      if (e.key === 'Escape' || e.key === 'Backspace') {
        if (showTrailer) { setShowTrailer(false); e.preventDefault(); e.stopPropagation(); return; }
        if (seasonDropdown) { setSeasonDropdown(false); e.preventDefault(); e.stopPropagation(); return; }
        e.preventDefault();
        e.stopPropagation();
        handleBackClick();
        return;
      }
      // ArrowLeft — voltar APENAS quando focado no botão voltar (row 0)
      // Nas outras rows, permite navegação horizontal normal entre botões
      if (e.key === 'ArrowLeft') {
        if (focusedRow === 0) {
          e.preventDefault();
          e.stopPropagation();
          handleBackClick();
          return;
        }
        // Nas action buttons (row 1), deixar spatial nav lidar com navegação horizontal
        return;
      }
      // ArrowRight — navegação horizontal (spatial nav cuida)
      if (e.key === 'ArrowRight') {
        return; // Deixar spatial nav lidar
      }
      // ArrowUp/ArrowDown — navegação vertical entre rows
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        playNavigateSound();
        if (e.key === 'ArrowUp') {
          if (focusedRow > 0) {
            setPosition(focusedRow - 1, 0);
          } else {
            // Wrap: ir para última row
            setPosition(Math.min(totalNavRows - 1, 1), 0);
          }
        } else {
          if (focusedRow < totalNavRows - 1) {
            setPosition(focusedRow + 1, 0);
          } else {
            // Wrap: ir para row 0
            setPosition(0, 0);
          }
        }
      }
    };
    window.addEventListener('keydown', handler, { capture: true });
    return () => window.removeEventListener('keydown', handler, { capture: true });
  }, [handleBackClick, showTrailer, seasonDropdown, focusedRow, setPosition, totalNavRows]);

  /* ───── foco inicial: botão Voltar (row 0) para TV Box — Back/Enter funciona logo ───── */
  const backButtonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!loading) {
      const t = setTimeout(() => {
        setPosition(0, 0); // Voltar em row 0 — usuário pode Back/Enter imediatamente
        backButtonRef.current?.focus({ preventScroll: false });
      }, 250); // Delay para DOM/spatial nav estar pronto
      return () => clearTimeout(t);
    }
  }, [loading, setPosition]);

  /* ───── loading ───── */
  if (loading) {
    return (
      <div className="fixed inset-0 bg-black flex items-center justify-center z-50">
        <div className="w-12 h-12 border-4 border-[#E50914] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div id="details-focus-trap" ref={scrollRef} className="fixed inset-0 z-50 overflow-y-auto overflow-x-hidden bg-black text-white font-sans selection:bg-white/20">
      {/* Row 0: botão Voltar — wrapper para spatial nav encontrar */}
      <div className="fixed top-0 left-0 z-[99999]" data-nav-row="0" data-nav-wrap="true">
        <button
          ref={backButtonRef}
          type="button"
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleBackClick(); }}
          onPointerDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowLeft' || e.key === 'Escape' || e.key === 'Backspace') {
              e.preventDefault();
              e.stopPropagation();
              handleBackClick();
            }
          }}
          className="mt-8 ml-8 w-14 h-14 rounded-full flex items-center justify-center cursor-pointer transition-all hover:scale-110 active:scale-95 focus:outline-none focus:ring-2 focus:ring-white/50 border border-white/10 hover:bg-white/10 bg-black/40 backdrop-blur-xl"
          style={{ pointerEvents: 'auto' }}
          aria-label="Voltar"
          data-nav-back
          data-nav-item
          data-nav-col="0"
          tabIndex={0}
        >
          <ArrowLeft size={24} className="group-hover:-translate-x-1 transition-transform" />
        </button>
      </div>

      {/* ══════ HERO BACKDROP ══════ */}
      <div className="relative w-full h-[85vh] min-h-[600px]">
        {/* Background image */}
        <div className="absolute inset-0">
          <img src={backdropUrl} alt={title} className="w-full h-full object-cover object-top" />
          {/* Cinematic gradients - Neutral/Black */}
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/20 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 h-64 bg-gradient-to-t from-black to-transparent" />
        </div>

        {/* Trailer overlay */}
        <AnimatePresence>
          {showTrailer && trailerKey && extractYoutubeVideoId(trailerKey) && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-20 bg-black/80 backdrop-blur-2xl"
            >
              <iframe
                title="Trailer"
                className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90%] h-[90%] max-w-7xl rounded-3xl shadow-2xl border border-white/10"
                src={`https://www.youtube.com/embed/${extractYoutubeVideoId(trailerKey)!}?autoplay=1&mute=0&controls=1&showinfo=0&rel=0&modestbranding=1`}
                allow="autoplay; encrypted-media"
              />
              <button
                onClick={() => setShowTrailer(false)}
                className="absolute top-8 right-8 z-30 w-12 h-12 rounded-full flex items-center justify-center transition-all hover:scale-110 hover:bg-white/20 active:scale-95 text-white/80"
                style={visionGlass(0.1, 40)}
              >
                <X size={24} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ══════ HERO CONTENT ══════ */}
        <div className="absolute bottom-0 left-0 right-0 z-10 px-8 md:px-16 pb-16">
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-4xl"
          >
            {/* Logo or title — 30% menor */}
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={title}
                className="max-h-[84px] max-w-[350px] w-auto object-contain drop-shadow-2xl mb-8 origin-left"
              />
            ) : (
              <h1 className="text-5xl md:text-7xl font-black tracking-tighter text-white drop-shadow-2xl mb-8 text-balance leading-tight">
                {title}
              </h1>
            )}

            {/* Tagline */}
            {tagline && (
              <p className="text-lg text-white/60 italic mb-6 font-medium tracking-wide border-l-2 border-[#E50914] pl-4">
                {tagline}
              </p>
            )}

            {/* Meta row */}
            <div className="flex items-center gap-3 mb-8 flex-wrap">
              {rating && (
                <div className="flex items-center gap-2 px-4 py-2 rounded-lg border border-white/10" style={visionGlass(0.1, 20)}>
                  <Star size={16} className="text-yellow-500" fill="currentColor" />
                  <span className="text-base font-bold text-white">{rating}</span>
                  {voteCount > 0 && <span className="text-[10px] text-white/40 font-medium">({voteCount.toLocaleString('pt-BR')})</span>}
                </div>
              )}
              {year && (
                <div className="px-4 py-2 rounded-lg border border-white/10 text-sm font-medium text-white/90" style={visionGlass(0.05, 20)}>
                  {year}
                </div>
              )}
              {runtime && !isSeries && (
                <div className="px-4 py-2 rounded-lg border border-white/10 text-sm font-medium text-white/90" style={visionGlass(0.05, 20)}>
                  {runtime}
                </div>
              )}
              {isSeries && (
                <div className="px-4 py-2 rounded-lg border border-white/10 text-sm font-medium text-white/90" style={visionGlass(0.05, 20)}>
                  {detail?.number_of_seasons || media.seasons || 1} Temporadas
                </div>
              )}
              {isSeries && numberOfEpisodes > 0 && (
                <div className="px-4 py-2 rounded-lg border border-white/10 text-sm font-medium text-white/90" style={visionGlass(0.05, 20)}>
                  {numberOfEpisodes} Episódios
                </div>
              )}
              <div className="px-3 py-1.5 rounded border border-white/20 text-[10px] font-bold text-white/50 uppercase tracking-[0.2em]">
                4K HDR
              </div>
              <div className="px-3 py-1.5 rounded border border-white/20 text-[10px] font-bold text-white/50 uppercase tracking-[0.2em]">
                Dolby Atmos
              </div>
            </div>

            {/* Genres */}
            {genres.length > 0 && (
              <div className="flex items-center gap-3 mb-10 flex-wrap">
                {genres.slice(0, 4).map((g: string) => (
                  <span
                    key={g}
                    className="text-[11px] font-bold uppercase tracking-[0.15em] px-4 py-1.5 rounded-full text-white/60 border border-white/10 bg-white/[0.02]"
                  >
                    {g}
                  </span>
                ))}
              </div>
            )}

            {/* Botões pequenos — glow roxo atrás */}
            <div
              className="redx-glow-buttons flex items-center gap-2 flex-wrap relative"
              data-nav-row="1"
            >
              {/* Assistir — vidro roxo */}
              <button
                onClick={() => { playSelectSound(); onPlay(); }}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); playSelectSound(); onPlay(); } }}
                className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-white font-semibold text-[10px]
                  hover:brightness-110 active:scale-[0.98] transition-all duration-300
                  focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400/60 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
                style={glassyPurpleAssistir}
                data-nav-item
                data-nav-col="0"
              >
                <Play size={12} fill="currentColor" className="shrink-0" />
                <span>Assistir</span>
              </button>

              {/* Adicionar à lista */}
              <button
                onClick={() => { playSelectSound(); toggleWatchlist(); }}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); playSelectSound(); toggleWatchlist(); } }}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl font-semibold text-[10px] shrink-0 transition-all duration-300
                  hover:bg-white/15 active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-white/50 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent
                  ${inWatchlist ? 'text-white' : 'text-white/90 hover:text-white'}`}
                style={visionProSecondary}
                title={inWatchlist ? 'Remover da Lista' : 'Adicionar à lista'}
                data-nav-item
                data-nav-col="1"
              >
                {inWatchlist ? <Check size={12} strokeWidth={2.5} /> : <Plus size={12} strokeWidth={2} />}
                <span>{inWatchlist ? 'Na Lista' : 'Adicionar'}</span>
              </button>

              {/* Assistir mais tarde */}
              <button
                onClick={() => { playSelectSound(); toggleWatchLater(); }}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); playSelectSound(); toggleWatchLater(); } }}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl font-semibold text-[10px] shrink-0 transition-all duration-300
                  hover:bg-white/15 active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-white/50 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent
                  ${inWatchLater ? 'text-white' : 'text-white/90 hover:text-white'}`}
                style={visionProSecondary}
                title={inWatchLater ? 'Remover de Ver Depois' : 'Assistir mais tarde'}
                data-nav-item
                data-nav-col="2"
              >
                {inWatchLater ? <Check size={12} strokeWidth={2.5} /> : <Clock size={12} strokeWidth={2} />}
                <span>{inWatchLater ? 'Adicionado' : 'Ver Depois'}</span>
              </button>
            </div>
          </motion.div>
        </div>
      </div>

      {/* ══════ CONTENT AREA ══════ */}
      <div className="relative z-10 -mt-10 pb-24">
        {/* Overview */}
        <motion.section
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.2, duration: 0.6 }}
          className="mx-8 md:mx-16 p-10 rounded-[2rem] relative overflow-hidden"
          style={{
            ...visionGlass(0.04, 60),
            boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.06)',
          }}
        >
          <div className="flex items-center gap-4 mb-6">
            <h3 className="text-xs uppercase font-black tracking-[0.4em] text-white/50">Sinopse</h3>
            <div className="h-px flex-1 bg-white/10" />
          </div>
          <p className="text-lg md:text-xl text-white/80 leading-relaxed font-light">{overview || 'Nenhuma descrição disponível.'}</p>
        </motion.section>

        {/* Informações TMDB — VisionOS Premium */}
        {(originalTitle || status || productionCompanies.length > 0 || productionCountries.length > 0 || spokenLanguages.length > 0 || budget || revenue || imdbId || homepage) && (
          <motion.section
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.25, duration: 0.6 }}
            className="mx-8 md:mx-16 mt-8 p-10 rounded-[2rem] relative overflow-hidden"
            style={{
              ...visionGlass(0.04, 60),
              boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.06)',
            }}
          >
            <div className="flex items-center gap-4 mb-8">
              <h3 className="text-xs uppercase font-black tracking-[0.4em] text-white/50">Informações</h3>
              <div className="h-px flex-1 bg-white/10" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-white/80">
              {originalTitle && originalTitle !== title && (
                <div className="flex items-start gap-3">
                  <Film size={18} className="text-white/40 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-[10px] uppercase tracking-widest text-white/40 mb-0.5">Título original</p>
                    <p className="text-sm font-medium">{originalTitle}</p>
                  </div>
                </div>
              )}
              {status && (
                <div className="flex items-start gap-3">
                  <Clock size={18} className="text-white/40 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-[10px] uppercase tracking-widest text-white/40 mb-0.5">Status</p>
                    <p className="text-sm font-medium capitalize">{status.replace(/_/g, ' ')}</p>
                  </div>
                </div>
              )}
              {productionCompanies.length > 0 && (
                <div className="flex items-start gap-3 md:col-span-2">
                  <Building2 size={18} className="text-white/40 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-[10px] uppercase tracking-widest text-white/40 mb-1">Produção</p>
                    <p className="text-sm font-medium">{productionCompanies.map((c: any) => c.name).join(', ')}</p>
                  </div>
                </div>
              )}
              {productionCountries.length > 0 && (
                <div className="flex items-start gap-3">
                  <MapPin size={18} className="text-white/40 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-[10px] uppercase tracking-widest text-white/40 mb-0.5">Países</p>
                    <p className="text-sm font-medium">{productionCountries.map((c: any) => c.name).join(', ')}</p>
                  </div>
                </div>
              )}
              {spokenLanguages.length > 0 && (
                <div className="flex items-start gap-3">
                  <Languages size={18} className="text-white/40 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-[10px] uppercase tracking-widest text-white/40 mb-0.5">Idiomas</p>
                    <p className="text-sm font-medium">{spokenLanguages.map((l: any) => l.english_name || l.name).join(', ')}</p>
                  </div>
                </div>
              )}
              {!isSeries && budget && (
                <div className="flex items-start gap-3">
                  <DollarSign size={18} className="text-white/40 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-[10px] uppercase tracking-widest text-white/40 mb-0.5">Orçamento</p>
                    <p className="text-sm font-medium">{budget}</p>
                  </div>
                </div>
              )}
              {!isSeries && revenue && (
                <div className="flex items-start gap-3">
                  <DollarSign size={18} className="text-white/40 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-[10px] uppercase tracking-widest text-white/40 mb-0.5">Bilheteria</p>
                    <p className="text-sm font-medium">{revenue}</p>
                  </div>
                </div>
              )}
              {imdbId && (
                <a
                  href={`https://www.imdb.com/title/${imdbId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-white/70 hover:text-white transition-colors"
                >
                  <ExternalLink size={16} />
                  <span className="text-sm font-medium">IMDb</span>
                </a>
              )}
              {homepage && (
                <a
                  href={homepage}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-white/70 hover:text-white transition-colors"
                >
                  <Globe size={16} />
                  <span className="text-sm font-medium truncate max-w-[200px]">Site oficial</span>
                </a>
              )}
              {releaseDate && (
                <div className="flex items-start gap-3">
                  <Clock size={18} className="text-white/40 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-[10px] uppercase tracking-widest text-white/40 mb-0.5">{isSeries ? 'Primeira exibição' : 'Lançamento'}</p>
                    <p className="text-sm font-medium">{new Date(releaseDate).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })}</p>
                  </div>
                </div>
              )}
              {isSeries && lastAirDate && (
                <div className="flex items-start gap-3">
                  <Clock size={18} className="text-white/40 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-[10px] uppercase tracking-widest text-white/40 mb-0.5">Última exibição</p>
                    <p className="text-sm font-medium">{new Date(lastAirDate).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })}</p>
                  </div>
                </div>
              )}
              {popularity && popularity > 0 && (
                <div className="flex items-start gap-3">
                  <Star size={18} className="text-white/40 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-[10px] uppercase tracking-widest text-white/40 mb-0.5">Popularidade TMDB</p>
                    <div className="flex items-center gap-3">
                      <div className="h-1.5 w-32 rounded-full bg-white/10 overflow-hidden">
                        <div className="h-full rounded-full bg-gradient-to-r from-[#E50914] to-[#6D28D9]" style={{ width: `${Math.min(100, popularity / 10)}%` }} />
                      </div>
                      <span className="text-sm font-medium">{popularity}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </motion.section>
        )}

        {/* ══════ SEASONS & EPISODES (Series only) ══════ */}
        {isSeries && seasons.length > 0 && (
          <motion.section
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.3, duration: 0.6 }}
            className="mx-8 md:mx-16 mt-8 p-10 rounded-[2rem] overflow-hidden"
            style={visionGlass(0.03, 60)}
          >
            <div className="flex items-center justify-between mb-10">
              <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-white/90">Episódios</h2>

              {/* Season selector */}
              <div className="relative z-20">
                <button
                  onClick={() => setSeasonDropdown(p => !p)}
                  className="flex items-center gap-3 px-6 py-3 rounded-xl text-sm font-bold transition-all hover:bg-white/10 active:scale-95 border border-white/10"
                  style={visionGlass(0.05, 40)}
                >
                  Temporada {selectedSeason}
                  <ChevronDown size={14} className={`transition-transform duration-300 ${seasonDropdown ? 'rotate-180' : ''}`} />
                </button>

                <AnimatePresence>
                  {seasonDropdown && (
                    <motion.div
                      initial={{ opacity: 0, y: -10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -10, scale: 0.95 }}
                      className="absolute right-0 top-full mt-2 rounded-xl overflow-hidden min-w-[200px] border border-white/10 shadow-2xl bg-[#1a1a1a]"
                    >
                      {seasons.map(s => (
                        <button
                          key={s.season_number}
                          onClick={() => {
                            setSelectedSeason(s.season_number);
                            setSeasonDropdown(false);
                            playSelectSound();
                          }}
                          className={`w-full px-5 py-4 text-left text-sm font-bold transition-all border-b border-white/5 last:border-0
                            ${s.season_number === selectedSeason ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5 hover:text-white'}`}
                        >
                          Temporada {s.season_number}
                          {s.episode_count ? <span className="text-[10px] ml-auto opacity-50 block uppercase tracking-wider mt-0.5">{s.episode_count} eps</span> : null}
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Episode list — D-pad navigable */}
            <div className="grid grid-cols-1 gap-4" data-nav-row="2">
              {episodes.map((ep, idx) => (
                <motion.div
                  key={ep.id || idx}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.05 }}
                  className="flex items-center gap-6 rounded-2xl p-4 transition-all duration-300 hover:bg-white/[0.06] group cursor-pointer border border-transparent hover:border-white/10 focus-visible:border-white/30 focus-visible:bg-white/[0.08] outline-none"
                  onClick={() => {
                    playSelectSound();
                    onPlay();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      playSelectSound();
                      onPlay();
                    }
                  }}
                  tabIndex={0}
                  data-nav-item
                  data-nav-col={idx}
                  role="button"
                  aria-label={`Episódio ${ep.episode_number}: ${ep.name}`}
                >
                  {/* Thumbnail */}
                  <div className="relative w-48 aspect-video rounded-xl overflow-hidden flex-shrink-0 bg-white/5 shadow-2xl">
                    {ep.still_path ? (
                      <img
                        src={getImageUrl(ep.still_path, 'w500')}
                        alt={ep.name}
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-white/10">
                        <Film size={24} />
                      </div>
                    )}
                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-300 bg-black/40 backdrop-blur-[2px]">
                      <div className="w-12 h-12 rounded-full bg-white text-black flex items-center justify-center shadow-lg transform scale-90 group-hover:scale-100 transition-transform">
                        <Play size={20} fill="black" className="ml-1" />
                      </div>
                    </div>
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0 pr-4">
                    <div className="flex items-center gap-3 mb-2">
                      <span className="text-[10px] font-black text-white/60 uppercase tracking-widest border border-white/10 px-2 py-0.5 rounded">
                        EP{ep.episode_number}
                      </span>
                      <h4 className="text-base font-bold text-white group-hover:text-[#E50914] transition-colors">{ep.name}</h4>
                    </div>
                    <p className="text-sm text-white/50 line-clamp-2 leading-relaxed font-light">
                      {ep.overview || 'Sinopse não disponível.'}
                    </p>
                    <div className="flex gap-4 mt-3">
                      <span className="text-[10px] text-white/30 font-medium flex items-center gap-1">
                        <Clock size={10} /> 45m
                      </span>
                    </div>
                  </div>
                </motion.div>
              ))}

              {episodes.length === 0 && !loading && (
                <div className="py-20 text-center rounded-3xl border border-dashed border-white/10 bg-white/[0.02]">
                  <Tv size={40} className="mx-auto mb-4 text-white/20" />
                  <p className="text-white/30 font-bold uppercase tracking-[0.2em] text-xs">Nenhum episódio disponível</p>
                </div>
              )}
            </div>
          </motion.section>
        )}

        {/* ══════ CAST ══════ */}
        {cast.length > 0 && (
          <motion.section
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.5, duration: 0.6 }}
            className="mx-8 md:mx-16 mt-8 p-10 rounded-[2rem] overflow-hidden"
            style={visionGlass(0.03, 60)}
          >
            <div className="flex items-center gap-4 mb-8">
              <Users size={20} className="text-white/40" />
              <h2 className="text-xl md:text-2xl font-bold tracking-tight text-white/90">Elenco Principal</h2>
            </div>

            <div className="flex gap-8 overflow-x-auto pb-4 no-scrollbar">
              {cast.map((actor) => (
                <div
                  key={actor.id}
                  className="flex-shrink-0 flex flex-col items-center gap-3 w-28 group"
                >
                  <div
                    className="w-24 h-24 rounded-full overflow-hidden transition-all duration-500 group-hover:scale-110 shadow-lg border border-white/10 grayscale group-hover:grayscale-0"
                  >
                    {actor.profile_path ? (
                      <img
                        src={getImageUrl(actor.profile_path, 'w200')}
                        alt={actor.name}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-white/5 text-white/20 text-xl font-bold">
                        {actor.name[0]}
                      </div>
                    )}
                  </div>
                  <div className="text-center w-full">
                    <p className="text-xs font-bold text-white/90 truncate mb-0.5">{actor.name}</p>
                    <p className="text-[10px] text-white/40 uppercase tracking-widest truncate">{actor.character}</p>
                  </div>
                </div>
              ))}
            </div>
          </motion.section>
        )}
      </div>
    </div>
  );
};

export default React.memo(Details);
