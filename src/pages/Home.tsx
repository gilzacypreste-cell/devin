import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Media } from '../types';
import MediaRow from '@/components/MediaRow';
import HeroBanner from '@/components/HeroBanner';
import { channelsService } from '@/services/channelsService';
import StreamingPlatforms, { platforms } from '@/components/StreamingPlatforms';
import HomeSkeleton from '@/components/HomeSkeleton';
import { Film, Tv } from 'lucide-react';

const ROW_HEIGHT = 320;
const VISIBLE_BUFFER = 3;

function useRowWindowing(totalRows: number) {
  const [visibleRange, setVisibleRange] = useState({ start: 0, end: VISIBLE_BUFFER * 2 });

  useEffect(() => {
    const handler = () => {
      const scrollY = window.scrollY;
      const viewportH = window.innerHeight;
      const heroOffset = 600;
      const startRow = Math.max(0, Math.floor((scrollY - heroOffset) / ROW_HEIGHT) - VISIBLE_BUFFER);
      const endRow = Math.min(totalRows - 1, Math.ceil((scrollY + viewportH - heroOffset) / ROW_HEIGHT) + VISIBLE_BUFFER);
      setVisibleRange(prev => {
        if (prev.start === startRow && prev.end === endRow) return prev;
        return { start: startRow, end: endRow };
      });
    };
    window.addEventListener('scroll', handler, { passive: true });
    handler();
    return () => window.removeEventListener('scroll', handler);
  }, [totalRows]);

  return visibleRange;
}

interface RowDescriptor {
  key: string;
  title: string;
  items: Media[];
  rowIndex: number;
  type: 'row' | 'header';
  headerIcon?: 'film' | 'tv';
}

const CatalogRows: React.FC<{
  recentlyAdded: Media[];
  trendingMovies: Media[];
  trendingSeries: Media[];
  movieGenreEntries: [string, Media[]][];
  seriesGenreEntries: [string, Media[]][];
  movieGenreStartRow: number;
  seriesGenreStartRow: number;
  RECENTLY_ADDED_ROW: number;
  TRENDING_MOVIES_ROW: number;
  TRENDING_SERIES_ROW: number;
  onSelect: (m: Media) => void;
  onPlay?: (m: Media) => void;
}> = React.memo(({
  recentlyAdded, trendingMovies, trendingSeries,
  movieGenreEntries, seriesGenreEntries,
  movieGenreStartRow, seriesGenreStartRow,
  RECENTLY_ADDED_ROW, TRENDING_MOVIES_ROW, TRENDING_SERIES_ROW,
  onSelect, onPlay,
}) => {
  const allRows = useMemo(() => {
    const rows: RowDescriptor[] = [];
    if (recentlyAdded.length > 0) rows.push({ key: 'recent', title: 'Recém Adicionados', items: recentlyAdded, rowIndex: RECENTLY_ADDED_ROW, type: 'row' });
    if (trendingMovies.length > 0) rows.push({ key: 'trend-movies', title: 'Filmes em Alta', items: trendingMovies, rowIndex: TRENDING_MOVIES_ROW, type: 'row' });
    rows.push({ key: 'header-films', title: 'Filmes', items: [], rowIndex: -1, type: 'header', headerIcon: 'film' });
    movieGenreEntries.forEach(([genre, items], idx) => rows.push({ key: `movie-${genre}`, title: genre, items, rowIndex: movieGenreStartRow + idx, type: 'row' }));
    if (trendingSeries.length > 0) rows.push({ key: 'trend-series', title: 'Séries em Alta', items: trendingSeries, rowIndex: TRENDING_SERIES_ROW, type: 'row' });
    rows.push({ key: 'header-series', title: 'Séries', items: [], rowIndex: -1, type: 'header', headerIcon: 'tv' });
    seriesGenreEntries.forEach(([genre, items], idx) => rows.push({ key: `series-${genre}`, title: genre, items, rowIndex: seriesGenreStartRow + idx, type: 'row' }));
    return rows;
  }, [recentlyAdded, trendingMovies, trendingSeries, movieGenreEntries, seriesGenreEntries, movieGenreStartRow, seriesGenreStartRow, RECENTLY_ADDED_ROW, TRENDING_MOVIES_ROW, TRENDING_SERIES_ROW]);

  const { start, end } = useRowWindowing(allRows.length);

  return (
    <>
      {allRows.map((row, idx) => {
        const isVisible = idx >= start && idx <= end;
        if (row.type === 'header') {
          const Icon = row.headerIcon === 'film' ? Film : Tv;
          return (
            <div key={row.key} className="px-6 md:px-12 pt-8">
              <div className="flex items-center gap-4 mb-2">
                <Icon className="w-6 h-6 text-[#E50914]" />
                <h2 className="text-2xl md:text-3xl font-black tracking-tight uppercase italic">{row.title}</h2>
                <div className="h-0.5 flex-1 bg-gradient-to-r from-[#E50914]/30 to-transparent" />
              </div>
            </div>
          );
        }
        if (!isVisible) {
          return <div key={row.key} style={{ height: `${ROW_HEIGHT}px` }} data-nav-row={row.rowIndex} />;
        }
        return (
          <MediaRow
            key={row.key}
            title={row.title}
            items={row.items}
            onSelect={onSelect}
            onPlay={onPlay}
            rowIndex={row.rowIndex}
          />
        );
      })}
    </>
  );
});

interface HomeProps {
  movies: Media[];
  series: Media[];
  trendingMovies: Media[];
  trendingSeries: Media[];
  moviesByGenre: Map<string, Media[]>;
  seriesByGenre: Map<string, Media[]>;
  onSelectMedia: (media: Media) => void;
  onPlayMedia?: (media: Media) => void;
  catalogLoading?: boolean;
}

const Home: React.FC<HomeProps> = ({
  movies, series,
  trendingMovies, trendingSeries,
  moviesByGenre, seriesByGenre,
  onSelectMedia,
  onPlayMedia,
  catalogLoading = false,
}) => {
  // Prefetch canais em background para carregamento rápido ao abrir Live TV
  useEffect(() => {
    channelsService.loadChannels().catch(() => { });
  }, []);

  // ─── TODOS OS HOOKS DEVEM VIR ANTES DE QUALQUER RETURN CONDICIONAL ───
  const [filter, setFilter] = useState<string | null>(null);
  const bgRef = useRef<HTMLDivElement>(null);

  const movieGenreEntries = useMemo(() => {
    if (!moviesByGenre || !(moviesByGenre instanceof Map)) return [];
    return Array.from(moviesByGenre.entries()).filter(([_, items]) => items && items.length > 0);
  }, [moviesByGenre]);

  const seriesGenreEntries = useMemo(() => {
    if (!seriesByGenre || !(seriesByGenre instanceof Map)) return [];
    return Array.from(seriesByGenre.entries()).filter(([_, items]) => items && items.length > 0);
  }, [seriesByGenre]);

  const platformAliases: Record<string, string[]> = useMemo(() => ({
    'Netflix': ['netflix'],
    'Prime Video': ['amazon prime video', 'prime video', 'amazon video'],
    'Disney+': ['disney plus', 'disney+'],
    'Max': ['hbo max', 'max'],
    'Globoplay': ['globoplay'],
    'Apple TV+': ['apple tv', 'apple tv+', 'apple tv store'],
    'Paramount+': ['paramount plus', 'paramount+'],
    'HBO Max': ['hbo max'],
    'Pluto TV': ['pluto tv'],
    'Crunchyroll': ['crunchyroll'],
    'Claro Video': ['claro video', 'claro tv'],
    'Warner Bros': ['warner'],
  }), []);

  const allContent = useMemo(() => [...(movies || []), ...(series || [])], [movies, series]);
  const filteredMedia = useMemo(() => {
    try {
      if (!filter) return null;
      const aliases = platformAliases[filter] || [filter.toLowerCase()];
      return allContent.filter(m => {
        if (!m || !m.platform) return false;
        const p = String(m.platform).toLowerCase();
        return aliases.some(alias => p.includes(alias));
      });
    } catch (e) {
      console.error('[Home.tsx] Error filtering media', e);
      return [];
    }
  }, [allContent, filter, platformAliases]);

  const handleSelectMedia = useCallback((m: Media) => onSelectMedia(m), [onSelectMedia]);

  const RECENTLY_ADDED_ROW = 2;
  const TRENDING_MOVIES_ROW = 3;
  const movieGenreStartRow = TRENDING_MOVIES_ROW + 1;
  const TRENDING_SERIES_ROW = movieGenreStartRow + movieGenreEntries.length;
  const seriesGenreStartRow = TRENDING_SERIES_ROW + 1;

  const recentlyAdded = useMemo(() => {
    // FALLBACK DEFENSIVO: previne crash caso movies ou series se corrompam para undefined/null durante o fetch
    const safeMovies = Array.isArray(movies) ? movies : [];
    const safeSeries = Array.isArray(series) ? series : [];

    return [...safeMovies, ...safeSeries]
      .filter(m => m && m.stream_url)
      .slice(0, 20);
  }, [movies, series]);

  // Return condicional APÓS todos os hooks — regra obrigatória do React
  if (catalogLoading) return <HomeSkeleton />;

  if (catalogLoading && !trendingMovies.length && !trendingSeries.length) {
    return <HomeSkeleton />;
  }

  // Guard defensivo: moviesByGenre/seriesByGenre devem ser Map (evita crash em edge cases)
  if (!(moviesByGenre instanceof Map) || !(seriesByGenre instanceof Map)) {
    return <HomeSkeleton />;
  }

  return (
    <div className="w-full min-h-screen bg-[#090912] pt-6 pb-20 overflow-x-hidden">
      {/* Hero Banner */}
      {!filter && (
        <div className="mt-0 relative z-0 w-full flex flex-col" style={{ height: '100vh', minHeight: '100vh' }}>
          <div className="flex-1 min-h-0 overflow-hidden relative" data-nav-row="0">
            <HeroBanner onPlayMedia={onPlayMedia} onSelectMedia={onSelectMedia} dbMedia={allContent} />
          </div>
          {/* Platforms Bar */}
          <div
            className="w-full flex-shrink-0 flex items-center justify-center py-4 relative z-10"
            style={{
              background: 'linear-gradient(180deg, rgba(13,11,26,0) 0%, rgba(13,11,26,0.95) 50%, #090912 100%)',
            }}
            data-nav-row="1"
          >
            <StreamingPlatforms onSelectPlatform={(name) => setFilter(name)} />
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="modern-home-content relative z-20">

        {/* Results with Filter */}
        {filter && (
          <section className="mt-12 space-y-8 pb-20">
            <div className="px-6 md:px-12 flex justify-between items-center mb-12">
              <div className="flex items-center gap-8 animate-in fade-in slide-in-from-left duration-1000">
                {platforms.find(p => p.name === filter) ? (
                  <div className="w-48 h-24 glass rounded-3xl p-6 flex items-center justify-center border border-white/10 shadow-2xl relative overflow-hidden group">
                    <div className="absolute inset-0 bg-white/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                    <img
                      src={platforms.find(p => p.name === filter)?.logo}
                      alt={filter}
                      className="w-full h-full object-contain filter brightness-0 invert drop-shadow-[0_0_15px_rgba(255,255,255,0.3)]"
                    />
                  </div>
                ) : (
                  <h2 className="text-3xl md:text-5xl font-black tracking-tighter uppercase italic">
                    Resultados: <span className="text-[#E50914]">{filter}</span>
                  </h2>
                )}
                <div className="h-1.5 w-24 bg-[#E50914] shadow-[0_0_25px_rgba(229,9,20,0.6)] rounded-full"></div>
              </div>
              <button
                onClick={() => setFilter(null)}
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); setFilter(null); } }}
                className="px-8 py-3 rounded-full text-[10px] font-black uppercase tracking-[0.3em] overflow-hidden group relative focus:outline-none focus:ring-2 focus:ring-white/35 bg-white/[0.05] border border-white/10 transition-all duration-300"
              >
                <span className="relative z-10">Limpar Filtro</span>
                <div className="absolute inset-0 bg-[#E50914]/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300"></div>
              </button>
            </div>

            {filteredMedia && filteredMedia.length > 0 ? (
              <MediaRow
                title="Resultados"
                items={filteredMedia}
                onSelect={handleSelectMedia}
                onPlay={onPlayMedia}
                rowIndex={2}
              />
            ) : (
              <div className="text-center py-40 opacity-20">
                <p className="text-2xl md:text-3xl font-black uppercase tracking-[0.6em] animate-pulse">Sinal não encontrado</p>
              </div>
            )}
          </section>
        )}

        {/* Regular Catalog */}
        {!filter && (
          <CatalogRows
            recentlyAdded={recentlyAdded}
            trendingMovies={trendingMovies}
            trendingSeries={trendingSeries}
            movieGenreEntries={movieGenreEntries}
            seriesGenreEntries={seriesGenreEntries}
            movieGenreStartRow={movieGenreStartRow}
            seriesGenreStartRow={seriesGenreStartRow}
            RECENTLY_ADDED_ROW={RECENTLY_ADDED_ROW}
            TRENDING_MOVIES_ROW={TRENDING_MOVIES_ROW}
            TRENDING_SERIES_ROW={TRENDING_SERIES_ROW}
            onSelect={handleSelectMedia}
            onPlay={onPlayMedia}
          />
        )}
      </div>
    </div>
  );
};

export default React.memo(Home);
