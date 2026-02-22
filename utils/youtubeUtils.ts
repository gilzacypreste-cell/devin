/**
 * Extrai o ID do vídeo YouTube de qualquer formato.
 * Evita trailers corrompidos quando trailer_key ou trailer_url contém URL completa.
 *
 * Formatos suportados:
 * - "AWMW7a_5VHM" (apenas ID)
 * - "https://www.youtube.com/watch?v=AWMW7a_5VHM"
 * - "https://youtu.be/AWMW7a_5VHM"
 * - "https://www.youtube.com/embed/AWMW7a_5VHM"
 */
export function extractYoutubeVideoId(urlOrKey: string | null | undefined): string | null {
  if (!urlOrKey || typeof urlOrKey !== 'string') return null;
  const s = urlOrKey.trim();
  if (!s) return null;

  // Já é só o ID (11 caracteres típicos do YouTube)
  const idOnly = /^[a-zA-Z0-9_-]{10,12}$/;
  if (idOnly.test(s)) return s;

  // youtube.com/watch?v=ID
  const watchMatch = s.match(/(?:youtube\.com\/watch\?v=|youtube\.com\/v\/)([a-zA-Z0-9_-]{10,12})/);
  if (watchMatch) return watchMatch[1];

  // youtu.be/ID
  const shortMatch = s.match(/youtu\.be\/([a-zA-Z0-9_-]{10,12})/);
  if (shortMatch) return shortMatch[1];

  // youtube.com/embed/ID
  const embedMatch = s.match(/youtube\.com\/embed\/([a-zA-Z0-9_-]{10,12})/);
  if (embedMatch) return embedMatch[1];

  return null;
}
