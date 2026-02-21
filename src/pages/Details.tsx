import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Media, CastMember, Episode, Season, SimilarSeries } from '../types';
import {
  fetchSeriesDetail,
  fetchMovieDetail,
  fetchSeriesCredits,
  fetchSeasonEpisodes,
  fetchSimilarSeries,
  fetchSeriesProviders,
  getImageUrl,
  getLogo,
  getTrailer,
} from '@/services/tmdb';
import {
  getSeriesByTmdbId,
  getSeasons as getDBSeasons,
  getEpisodes as getDBEpisodes,
} from '@/services/supabaseService';
import { getCachedDetails } from '@/services/detailsPrefetchService';
import { userService } from '@/services/userService';
import { playSelectSound, playBackSound } from '@/utils/soundEffects';
import {
  Play,
  ArrowLeft,
  Plus,
  Check,
  Clock,
  Star,
  Calendar,
  Film,
  Tv,
  Users,
  ChevronDown,
  X,
} from 'lucide-react';

interface DetailsProps {
  media: Media;
  onPlay: () => void;
  onBack: () => void;
}

/* ------------------------------------------------------------------ */
/*  VisionOS Premium Glass Helper                                      */
/* ------------------------------------------------------------------ */
const visionGlass = (opacity = 0.05, blur = 50.0) => ({
  background: `rgba(255, 255, 255, ${opacity})`,
  backdropFilter: `blur(${blur}px)`,
  WebkitBackdropFilter: `blur(${blur}px)`,
  border: '1px solid rgba(255, 255, 255, 0.1)',
  boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
});

const Details: React.FC<DetailsProps> = ({ media, onPlay, onBack }) => {
  /* ───── state ───── */
  const [detail, setDetail] = useState<any>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [cast, setCast] = useState<CastMember[]>([]);
  const [similar, setSimilar] = useState<SimilarSeries[]>([]);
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
    if (!tmdbId) { setLoading(false); return; }

    const load = async () => {
      setLoading(true);
      try {
        const cached = getCachedDetails(tmdbId, isSeries ? 'series' : 'movie');
        let det: unknown;
        let logo: string | null;

        if (cached) {
          det = cached.detail;
          logo = cached.logo;
          setDetail(det);
          setLogoUrl(logo);
        }

        const fetches = cached
          ? [fetchSeriesCredits(tmdbId, isSeries ? 'series' : 'movie'), fetchSimilarSeries(tmdbId, isSeries ? 'series' : 'movie'), fetchSeriesProviders(tmdbId, isSeries ? 'series' : 'movie'), getTrailer(tmdbId, isSeries ? 'series' : 'movie')]
          : [isSeries ? fetchSeriesDetail(tmdbId) : fetchMovieDetail(tmdbId), fetchSeriesCredits(tmdbId, isSeries ? 'series' : 'movie'), fetchSimilarSeries(tmdbId, isSeries ? 'series' : 'movie'), fetchSeriesProviders(tmdbId, isSeries ? 'series' : 'movie'), getLogo(tmdbId, isSeries ? 'series' : 'movie'), getTrailer(tmdbId, isSeries ? 'series' : 'movie')];

        const results = await Promise.all(fetches);
        const cred = cached ? results[0] : results[1];
        const sim = cached ? results[1] : results[2];
        const trailer = cached ? results[3] : results[5];

        if (!cached) {
          det = results[0];
          logo = (results[4] as string) || null;
          setDetail(det);
          setLogoUrl(logo);
        }
        setCast(cred.cast?.slice(0, 12) || []);
        setSimilar(sim?.slice(0, 12) || []);
        setTrailerKey(trailer || media.trailer_key || null);

        if (isSeries && (det as { seasons?: { season_number: number }[] })?.seasons) {
          const realSeasons = (det as { seasons: { season_number: number }[] }).seasons.filter((s) => s.season_number > 0);
          setSeasons(realSeasons);
          if (realSeasons.length > 0) setSelectedSeason(realSeasons[0].season_number);
        }

        // Check library
        const id = media.tmdb_id || media.id;
        if (id) {
          userService.checkStatus(id).then(s => {
            setInWatchlist(s.inWatchlist);
            setInWatchLater(s.inWatchLater);
          }).catch(() => { });
        }

        // DB episodes for series
        if (isSeries) {
          const dbSeries = await getSeriesByTmdbId(tmdbId);
          if (dbSeries) {
            const dbS = await getDBSeasons(dbSeries.id);
            setDbSeasons(dbS);
          }
        }
      } catch (err) {
        console.error('Details load error:', err);
      } finally {
        setLoading(false);
      }
    };
    load();
    scrollRef.current?.scrollTo({ top: 0 });
  }, [tmdbId, isSeries, media.id, media.tmdb_id, media.trailer_key]);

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSeason, tmdbId, isSeries]); // dbSeasons foi intencionalmente removido do array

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

  /* ───── keyboard ───── */
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Backspace') {
        if (showTrailer) { setShowTrailer(false); return; }
        if (seasonDropdown) { setSeasonDropdown(false); return; }
        playBackSound();
        onBack();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onBack, showTrailer, seasonDropdown]);

  /* ───── loading ───── */
  if (loading) {
    return (
      <div className="fixed inset-0 bg-black flex items-center justify-center z-50">
        <div className="w-12 h-12 border-4 border-[#E50914] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div ref={scrollRef} lang="pt-BR" className="fixed inset-0 z-50 overflow-y-auto overflow-x-hidden bg-black text-white font-sans selection:bg-white/20">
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
          {showTrailer && trailerKey && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-20 bg-black/80 backdrop-blur-2xl"
            >
              <iframe
                title="Trailer"
                className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90%] h-[90%] max-w-7xl rounded-3xl shadow-2xl border border-white/10"
                src={`https://www.youtube.com/embed/${trailerKey}?autoplay=1&mute=0&controls=1&showinfo=0&rel=0&modestbranding=1`}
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

        {/* Back button — fixed para permanecer visível ao rolar */}
        <motion.button
          type="button"
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          onClick={(e) => { e.stopPropagation(); playBackSound(); onBack(); }}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); playBackSound(); onBack(); } }}
          className="fixed top-8 left-8 z-[100] w-14 h-14 rounded-full flex items-center justify-center cursor-pointer transition-transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-white border border-white/10 hover:bg-white/10 group"
          style={visionGlass(0.1, 40)}
          tabIndex={0}
          aria-label="Voltar"
        >
          <ArrowLeft size={24} className="group-hover:-translate-x-1 transition-transform" />
        </motion.button>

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

            {/* Buttons — card de vidro (estilo home) */}
            <div className="flex items-center gap-4 p-4 rounded-2xl border border-white/10" style={visionGlass(0.08, 40)}>
              {/* Assistir — botão de vidro */}
              <button
                onClick={() => { playSelectSound(); onPlay(); }}
                className="flex items-center gap-3 px-10 py-4 rounded-xl font-bold text-lg text-white
                  hover:bg-white/15 hover:scale-[1.02] active:scale-95
                  transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-white/50 border border-white/15"
                style={visionGlass(0.1, 30)}
              >
                <Play size={24} fill="white" /> Assistir
              </button>

              {/* Watchlist */}
              <button
                onClick={() => { playSelectSound(); toggleWatchlist(); }}
                className={`w-14 h-14 flex items-center justify-center rounded-xl transition-all duration-300
                  hover:scale-105 active:scale-95 focus:outline-none focus:ring-2 focus:ring-white/50 border
                  ${inWatchlist ? 'bg-white/20 border-white/40 text-white' : 'text-white/60 border-white/10 hover:bg-white/10'}`}
                style={visionGlass(0.05, 30)}
                title={inWatchlist ? 'Remover da Lista' : 'Adicionar à lista'}
              >
                {inWatchlist ? <Check size={24} /> : <Plus size={24} />}
              </button>

              {/* Watch Later */}
              <button
                onClick={() => { playSelectSound(); toggleWatchLater(); }}
                className={`w-14 h-14 flex items-center justify-center rounded-xl transition-all duration-300
                  hover:scale-105 active:scale-95 focus:outline-none focus:ring-2 focus:ring-white/50 border
                  ${inWatchLater ? 'bg-white/20 border-white/40 text-white' : 'text-white/60 border-white/10 hover:bg-white/10'}`}
                style={visionGlass(0.05, 30)}
                title={inWatchLater ? 'Remover de Assistir depois' : 'Assistir depois'}
              >
                {inWatchLater ? <Check size={24} /> : <Clock size={24} />}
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
          className="mx-8 md:mx-16 p-10 rounded-[2rem] relative overflow-hidden backdrop-blur-3xl"
          style={visionGlass(0.03, 60)}
        >
          <div className="flex items-center gap-4 mb-6 opacity-60">
            <h3 className="text-xs uppercase font-black tracking-[0.4em] text-white/50">Sinopse</h3>
            <div className="h-px flex-1 bg-white/10" />
          </div>
          <p className="text-lg md:text-xl text-white/80 leading-relaxed font-light">{overview || 'Nenhuma descrição disponível.'}</p>
        </motion.section>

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

            {/* Episode list */}
            <div className="grid grid-cols-1 gap-4">
              {episodes.map((ep, idx) => (
                <motion.div
                  key={ep.id || idx}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.05 }}
                  className="flex items-center gap-6 rounded-2xl p-4 transition-all duration-300 hover:bg-white/[0.06] group cursor-pointer border border-transparent hover:border-white/10"
                  onClick={() => {
                    playSelectSound();
                    onPlay();
                  }}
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

        {/* ══════ SIMILAR TITLES ══════ */}
        {similar.length > 0 && (
          <motion.section
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.4, duration: 0.6 }}
            className="mx-8 md:mx-16 mt-8 p-10 rounded-[2rem] overflow-hidden"
            style={visionGlass(0.03, 60)}
          >
            <h2 className="text-xl md:text-2xl font-bold tracking-tight text-white/90 mb-8">Relacionados</h2>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-6">
              {similar.slice(0, 5).map(item => (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 group cursor-pointer"
                  onClick={() => { /* Navigation placeholder */ }}
                >
                  <div className="relative aspect-[2/3] rounded-2xl overflow-hidden transition-all duration-500 group-hover:scale-105 group-hover:-translate-y-2 shadow-xl group-hover:shadow-2xl border border-white/5">
                    {item.poster_path ? (
                      <img
                        src={getImageUrl(item.poster_path, 'w500')}
                        alt={item.name || item.title}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full bg-white/5 flex items-center justify-center text-white/10">
                        <Film size={24} />
                      </div>
                    )}
                  </div>
                </div>
              ))}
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
