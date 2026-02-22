import { Media, SeriesDetail, CastMember, CrewMember, Episode, SimilarSeries, Video, WatchProvider, PersonDetail } from '../types';
import { getFetchOptions, nextToken } from './tmdbKeys';

const API_KEY = import.meta.env.VITE_TMDB_API_KEY;
const BASE_URL = 'https://api.themoviedb.org/3';
const IMAGE_BASE_URL = 'https://image.tmdb.org/t/p';
const IMAGE_BASE = 'https://image.tmdb.org/t/p/original';

/** Fetch TMDB com retry em 429 (rotação de tokens) */
async function fetchTmdb(url: string): Promise<Response> {
  let res = await fetch(url, getFetchOptions());
  if (res.status === 429 && (await import('./tmdbKeys')).getTokenCount() > 1) {
    nextToken();
    res = await fetch(url, getFetchOptions());
  }
  return res;
}

const handleResponse = async (response: Response, errorMessage: string) => {
  if (!response.ok) throw new Error(`${errorMessage} (${response.status})`);
  return response.json();
};

export const getImageUrl = (path: string | null, size: 'original' | 'w500' | 'w200' | 'w1280' | 'w780' | 'h632' = 'original') => {
  if (!path) return 'https://images.unsplash.com/photo-1626814026160-2237a95fc5a0?q=80&w=500&auto=format&fit=crop';
  return `${IMAGE_BASE_URL}/${size}${path}`;
};

/** Retorna URL WebP otimizada para banners (Supabase posters bucket) quando disponível */
export const getBannerWebPUrl = (tmdbId: number | undefined, fallbackUrl: string): string => {
  if (!tmdbId || tmdbId <= 0) return fallbackUrl;
  // Supabase posters bucket — gerado por scripts/seedBannerWebp.mjs
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  if (!supabaseUrl) return fallbackUrl;
  return `${supabaseUrl}/storage/v1/object/public/posters/banner-${tmdbId}-poster.webp`;
};

export const fetchMovies = async (type: 'popular' | 'top_rated' = 'popular'): Promise<Media[]> => {
  const res = await fetchTmdb(`${BASE_URL}/movie/${type}?language=pt-BR`);
  const data = await res.json();
  return Promise.all(data.results.map((item: any) => transformTMDBItem(item, 'movie')));
};

export const fetchSeries = async (type: 'popular' | 'top_rated' = 'popular'): Promise<Media[]> => {
  const res = await fetchTmdb(`${BASE_URL}/tv/${type}?language=pt-BR`);
  const data = await res.json();
  return Promise.all(data.results.map((item: any) => transformTMDBItem(item, 'series')));
};

let genreMovieCache: Map<number, string> = new Map();
let genreTvCache: Map<number, string> = new Map();

async function getGenreMaps(): Promise<{ movie: Map<number, string>; tv: Map<number, string> }> {
  if (genreMovieCache.size > 0 && genreTvCache.size > 0) {
    return { movie: genreMovieCache, tv: genreTvCache };
  }
  const [movieRes, tvRes] = await Promise.all([
    fetchTmdb(`${BASE_URL}/genre/movie/list?language=pt-BR`),
    fetchTmdb(`${BASE_URL}/genre/tv/list?language=pt-BR`),
  ]);
  const movieData = await movieRes.json();
  const tvData = await tvRes.json();
  genreMovieCache = new Map((movieData.genres || []).map((g: any) => [g.id, g.name]));
  genreTvCache = new Map((tvData.genres || []).map((g: any) => [g.id, g.name]));
  return { movie: genreMovieCache, tv: genreTvCache };
}

/** IDs das séries curadas para o banner — APENAS este conteúdo (Prison Break, Suits, White Collar, Vikings, etc.) */
export const BANNER_TMDB_IDS = [
  2288,   // Prison Break
  37680,  // Suits (Homens de Terno)
  21510,  // Crimes do Colarinho Branco (White Collar)
  1396,   // Breaking Bad
  44217,  // Vikings
  1405,   // Dexter
  2691,   // Two and a Half Men
  119051, // Wandinha (Wednesday)
];

/** Busca as séries curadas do banner via TMDB (fallback quando banco não tem banner_order) */
export const fetchBannerSeriesByIds = async (ids = BANNER_TMDB_IDS): Promise<Media[]> => {
  const results: Media[] = [];
  for (const id of ids) {
    try {
      const res = await fetchTmdb(`${BASE_URL}/tv/${id}?language=pt-BR`);
      if (!res.ok) continue;
      const data = await res.json();
      const item = await transformTMDBItem(data, 'series');
      results.push(item);
    } catch { /* skip */ }
  }
  return results;
};

/** Busca 10 filmes + 10 séries populares do TMDB para o banner — poster 5s → trailer 15s → próximo */
export const fetchPopularBanners = async (limit = 20, mediaType: 'movie' | 'tv' | 'all' = 'all'): Promise<Media[]> => {
  let movies: Media[] = [];
  let series: Media[] = [];
  if (mediaType === 'all' || mediaType === 'movie') {
    movies = await fetchMovies('popular');
  }
  if (mediaType === 'all' || mediaType === 'tv') {
    series = await fetchSeries('popular');
  }
  const combined: Media[] = [];
  const movieCount = mediaType === 'tv' ? 0 : Math.min(10, movies.filter(m => m.backdrop).length);
  const seriesCount = mediaType === 'movie' ? 0 : Math.min(10, series.filter(s => s.backdrop).length);
  for (let i = 0; i < movieCount; i++) {
    if (movies[i]?.backdrop) combined.push(movies[i]);
  }
  for (let i = 0; i < seriesCount; i++) {
    if (series[i]?.backdrop) combined.push(series[i]);
  }
  return combined.slice(0, limit);
};

export const TRAILER_OVERRIDES: Record<number, string> = {
  2288: 'AWMW7a_5VHM',   // Prison Break (trailer oficial)
  37680: 'k13aNEQKawA',  // Suits (Homens de Terno)
  21510: 'c5iVTy-GuJ0',  // White Collar (Crimes do Colarinho Branco)
  1396: '0FfGm0Y4G8M',   // Breaking Bad
  44217: '9GgxinPwAGc',  // Vikings
  1405: '0g5T2zL_5rg',   // Dexter
  2691: 'HzY9B5G4WHo',   // Two and a Half Men
  119051: 'f6wgSkW7giQ', // Wandinha (Wednesday)
};

export const getTrailer = async (id: number, type: 'movie' | 'series'): Promise<string | undefined> => {
  if (TRAILER_OVERRIDES[id]) return TRAILER_OVERRIDES[id];
  const res = await fetchTmdb(`${BASE_URL}/${type === 'movie' ? 'movie' : 'tv'}/${id}/videos?language=pt-BR`);
  const data = await res.json();
  const trailer = data.results?.find((v: any) => v.type === 'Trailer' && v.site === 'YouTube');
  return trailer?.key;
};

/** Prioridade logo: pt-BR > pt (português) > en. Garante logos em português BR. */
function pickLogoPtBROrEn(logos: any[]): any | undefined {
  if (!logos?.length) return undefined;
  return logos.find((l: any) => l.iso_639_1 === 'pt-BR') ||
    logos.find((l: any) => l.iso_639_1 === 'pt') ||
    logos.find((l: any) => l.iso_639_1 === 'en') ||
    undefined;
}

export const getMediaDetailsByID = async (id: number, type: 'movie' | 'series') => {
  try {
    const res = await fetchTmdb(`${BASE_URL}/${type === 'movie' ? 'movie' : 'tv'}/${id}?append_to_response=videos,images&language=pt-BR&include_image_language=pt-BR,pt,en,null`);
    const data = await res.json();

    const trailerKey = TRAILER_OVERRIDES[id] ||
      data.videos?.results?.find((v: any) => v.type === 'Trailer' && v.site === 'YouTube' && (v.iso_639_1 === 'pt' || v.name.toLowerCase().includes('dublado'))) ||
      data.videos?.results?.find((v: any) => v.type === 'Trailer' && v.site === 'YouTube');
    const trailer = typeof trailerKey === 'string' ? { key: trailerKey } : trailerKey;

    const logo = pickLogoPtBROrEn(data.images?.logos || []);

    return {
      backdrop: data.backdrop_path ? `${IMAGE_BASE}${data.backdrop_path}` : undefined,
      poster: data.poster_path ? `${IMAGE_BASE_URL}/w500${data.poster_path}` : undefined,
      logo: logo ? `${IMAGE_BASE}${logo.file_path}` : undefined,
      trailer: trailer?.key,
      description: data.overview,
      year: new Date(data.release_date || data.first_air_date).getFullYear(),
      rating: data.vote_average?.toFixed(1)
    };
  } catch (error) {
    console.error('Error fetching details:', error);
    return null;
  }
};

export const getLogo = async (id: number, type: 'movie' | 'series'): Promise<string | undefined> => {
  try {
    const res = await fetchTmdb(`${BASE_URL}/${type === 'movie' ? 'movie' : 'tv'}/${id}/images?language=pt-BR&include_image_language=pt-BR,pt,en,null`);
    const data = await res.json();
    const logo = pickLogoPtBROrEn(data.logos || []);
    return logo ? `${IMAGE_BASE}${logo.file_path}` : undefined;
  } catch (error) {
    console.error('Error fetching logo:', error);
    return undefined;
  }
};

const transformTMDBItem = async (item: any, type: 'movie' | 'series'): Promise<Media> => {
  const backdrop = item.backdrop_path ? `${IMAGE_BASE}${item.backdrop_path}` : undefined;
  const poster = item.poster_path ? `${IMAGE_BASE_URL}/w500${item.poster_path}` : undefined;
  const genreIds = item.genre_ids || [];
  let genreNames: string[] = [];
  try {
    const { movie, tv } = await getGenreMaps();
    const map = type === 'movie' ? movie : tv;
    genreNames = genreIds.map((id: number) => map.get(id)).filter(Boolean) as string[];
  } catch { /* ignore */ }
  return {
    id: `${type}-${item.id}`,
    tmdb_id: item.id,
    title: item.title || item.name,
    type,
    description: item.overview,
    rating: item.adult ? '18+' : '14+',
    year: new Date(item.release_date || item.first_air_date).getFullYear(),
    genre: genreNames,
    backdrop: backdrop || poster,
    poster,
    stars: [],
    duration: type === 'movie' ? '2h 15m' : undefined,
    seasons: type === 'series' ? 1 : undefined
  };
};

// --- FUNÇÕES VISION STREAM ---

export const fetchSeriesDetail = async (id: number): Promise<SeriesDetail> => {
  const response = await fetch(`${BASE_URL}/tv/${id}?language=pt-BR`, getFetchOptions());
  return handleResponse(response, 'Falha ao carregar detalhes');
};

export const fetchMovieDetail = async (id: number): Promise<SeriesDetail> => {
    // Adaptado para retornar SeriesDetail mesmo sendo filme, para compatibilidade com a UI
    const response = await fetch(`${BASE_URL}/movie/${id}?language=pt-BR`, getFetchOptions());
    const data = await handleResponse(response, 'Falha ao carregar detalhes');
    // Adiciona campos faltantes para fingir que é SeriesDetail
    return {
        ...data,
        name: data.title,
        original_name: data.original_title,
        first_air_date: data.release_date,
        number_of_seasons: 0,
        number_of_episodes: 0,
        seasons: [],
        episode_run_time: [data.runtime],
        type: 'movie'
    };
};

export const fetchSeriesCredits = async (id: number, type: 'movie' | 'series' = 'series'): Promise<{ cast: CastMember[], crew: CrewMember[] }> => {
  const endpoint = type === 'movie' ? 'movie' : 'tv';
  const response = await fetch(`${BASE_URL}/${endpoint}/${id}/credits?language=pt-BR`, getFetchOptions());
  return handleResponse(response, 'Falha ao carregar créditos');
};

export const fetchPersonDetail = async (id: number): Promise<PersonDetail> => {
  const response = await fetch(`${BASE_URL}/person/${id}?language=pt-BR`, getFetchOptions());
  return handleResponse(response, 'Falha ao carregar detalhes do ator');
};

export const fetchSeriesVideos = async (id: number, type: 'movie' | 'series' = 'series'): Promise<Video[]> => {
  const endpoint = type === 'movie' ? 'movie' : 'tv';
  const response = await fetch(`${BASE_URL}/${endpoint}/${id}/videos?language=pt-BR`, getFetchOptions());
  const data = await handleResponse(response, 'Falha ao carregar vídeos');
  return data.results || [];
};

export const fetchSeasonEpisodes = async (seriesId: number, seasonNumber: number): Promise<Episode[]> => {
  const response = await fetch(`${BASE_URL}/tv/${seriesId}/season/${seasonNumber}?language=pt-BR`, getFetchOptions());
  const data = await handleResponse(response, 'Falha ao carregar episódios');
  return data.episodes || [];
};

export const fetchSimilarSeries = async (id: number, type: 'movie' | 'series' = 'series'): Promise<SimilarSeries[]> => {
  const endpoint = type === 'movie' ? 'movie' : 'tv';
  const response = await fetch(`${BASE_URL}/${endpoint}/${id}/similar?language=pt-BR`, getFetchOptions());
  const data = await handleResponse(response, 'Falha ao carregar similares');
  return data.results || [];
};

export const fetchSeriesProviders = async (id: number, type: 'movie' | 'series' = 'series'): Promise<WatchProvider[]> => {
  const endpoint = type === 'movie' ? 'movie' : 'tv';
  const response = await fetch(`${BASE_URL}/${endpoint}/${id}/watch/providers`, getFetchOptions());
  const data = await handleResponse(response, 'Falha ao carregar provedores');
  return data.results?.BR?.flatrate || [];
};

/**
 * Retorna o nome da plataforma de streaming principal para o Brasil (BR).
 * Consulta flatrate (assinatura) > ads > buy, retorna a primeira encontrada.
 * Retorna null se não houver informação.
 */
export const getWatchProviderName = async (tmdbId: number, type: 'movie' | 'series'): Promise<string | null> => {
  try {
    const endpoint = type === 'movie' ? 'movie' : 'tv';
    const response = await fetch(`${BASE_URL}/${endpoint}/${tmdbId}/watch/providers`, getFetchOptions());
    if (!response.ok) return null;
    const data = await response.json();
    const br = data.results?.BR;
    if (!br) return null;
    // Preferência: assinatura > ads > compra/aluguel
    const provider = br.flatrate?.[0] || br.ads?.[0] || br.rent?.[0] || br.buy?.[0];
    return provider?.provider_name || null;
  } catch {
    return null;
  }
};

export const fetchSeriesImages = async (id: number, type: 'movie' | 'series' = 'series'): Promise<any> => {
  const endpoint = type === 'movie' ? 'movie' : 'tv';
  const response = await fetch(`${BASE_URL}/${endpoint}/${id}/images`, getFetchOptions());
  return handleResponse(response, 'Falha ao carregar imagens');
};

export const searchMulti = async (query: string): Promise<any[]> => {
  if (!query) return [];
  const response = await fetch(`${BASE_URL}/search/multi?query=${encodeURIComponent(query)}&language=pt-BR&include_adult=false`, getFetchOptions());
  const data = await handleResponse(response, 'Erro na busca');
  return data.results || [];
};

export const searchAnyLang = async (query: string): Promise<any[]> => {
  if (!query) return [];
  const [ptRes, enRes] = await Promise.all([
    fetch(`${BASE_URL}/search/multi?query=${encodeURIComponent(query)}&language=pt-BR&include_adult=false`, getFetchOptions()),
    fetch(`${BASE_URL}/search/multi?query=${encodeURIComponent(query)}&language=en-US&include_adult=false`, getFetchOptions())
  ]);
  const ptData = await handleResponse(ptRes, 'Erro na busca (pt-BR)');
  const enData = await handleResponse(enRes, 'Erro na busca (en-US)');
  const combined = [...(ptData.results || []), ...(enData.results || [])];
  const seen = new Set<string>();
  return combined.filter((r: any) => {
    const key = `${r.media_type}-${r.id}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

// --- TMDB Namespace para HeroBanner ---
export const tmdb = {
  getTrending: async () => {
    const res = await fetch(`${BASE_URL}/trending/all/week?language=pt-BR`, getFetchOptions());
    return handleResponse(res, 'Erro ao buscar trending');
  },
};

export const fetchDetails = async (id: number, mediaType: string) => {
  const endpoint = mediaType === 'tv' ? 'tv' : 'movie';
  const res = await fetch(`${BASE_URL}/${endpoint}/${id}?append_to_response=videos,images&language=pt-BR&include_image_language=pt-BR,pt,en,null`, getFetchOptions());
  return handleResponse(res, 'Erro ao buscar detalhes');
};
