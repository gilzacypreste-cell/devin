/**
 * genreUtils.ts — Classificação correta de gêneros para o projeto
 * Garante que conteúdo infantil mostre apenas o que é adequado para crianças.
 */

import { Media } from '../types';

/** Gêneros que indicam conteúdo adequado para crianças (pt-BR e en do TMDB) */
export const KIDS_SAFE_GENRES = [
  'Animação',
  'Animation',
  'Família',
  'Family',
  'Kids',
  'Infantil',
  'Desenho',
  'Cartoon',
] as const;

/** Gêneros que indicam conteúdo NÃO adequado para crianças — excluir sempre */
export const ADULT_GENRES = [
  'Terror',
  'Horror',
  'Crime',
  'Thriller',
  'Suspense',
  'Guerra',
  'War',
  'Drama',
  'Mistério',
  'Mystery',
  'Documentário',
  'Documentary',
  'Reality',
  'Reality Show',
  'Talk Show',
  'News',
  'Notícias',
  'Soap',
  'Novela',
  'Policial',
  'Politica',
  'Politics',
] as const;

/** Normaliza nome de gênero para comparação (lowercase, sem acentos) */
function normalizeGenre(g: string): string {
  return (g || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim();
}

/** Verifica se o gênero está na lista (comparação normalizada, aceita pt-BR e en) */
function genreMatches(genre: string, list: readonly string[]): boolean {
  const n = normalizeGenre(genre);
  if (!n) return false;
  return list.some((item) => {
    const ni = normalizeGenre(item);
    return n === ni || n.includes(ni) || ni.includes(n);
  });
}

/** Mapeamento en→pt-BR para gêneros do TMDB. Normaliza para exibição consistente. */
export const GENRE_EN_TO_PT: Record<string, string> = {
  'Animation': 'Animação',
  'Family': 'Família',
  'Kids': 'Infantil',
  'Comedy': 'Comédia',
  'Adventure': 'Aventura',
  'Fantasy': 'Fantasia',
  'Action': 'Ação',
  'Drama': 'Drama',
  'Horror': 'Terror',
  'Thriller': 'Suspense',
  'Crime': 'Crime',
  'Sci-Fi': 'Ficção Científica',
  'Science Fiction': 'Ficção Científica',
  'Romance': 'Romance',
  'War': 'Guerra',
  'Documentary': 'Documentário',
  'Mystery': 'Mistério',
};

/** Converte gênero para pt-BR quando possível (para exibição consistente) */
export function genreToPtBr(genre: string): string {
  const trimmed = (genre || '').trim();
  return GENRE_EN_TO_PT[trimmed] ?? trimmed;
}

/**
 * Verifica se o conteúdo é adequado para a página Kids.
 * Regras: deve ter pelo menos um gênero kids-safe E não pode ter nenhum gênero adulto.
 * Se o item tiver flag `kids: true` no banco, considera kids mesmo sem gênero.
 */
export function isKidsContent(media: Media): boolean {
  const genres = Array.isArray(media.genre) ? media.genre : [];
  if (genres.length === 0) {
    // Se tem flag kids explícita no banco, confia
    return !!(media as any).kids === true;
  }

  // Tem algum gênero adulto? Exclui.
  const hasAdult = genres.some((g) => genreMatches(g, ADULT_GENRES));
  if (hasAdult) return false;

  // Tem algum gênero kids-safe?
  const hasKidsGenre = genres.some((g) => genreMatches(g, KIDS_SAFE_GENRES));
  return hasKidsGenre;
}

/**
 * Filtra lista de Media para conteúdo kids-only.
 */
export function filterKidsContent(items: Media[]): Media[] {
  return items.filter(isKidsContent);
}
