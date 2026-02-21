import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Media } from '../types';
import { getMediaDetailsByID } from '../services/tmdb';
import { tmdbSync } from '../services/tmdbSync';
import { motion, AnimatePresence } from 'framer-motion';
import { getMediaPoster } from '../utils/mediaUtils';
import { playSelectSound } from '../utils/soundEffects';

interface MediaCardProps {
  media: Media;
  onClick: () => void;
  onPlay?: () => void;
  size?: 'sm' | 'md' | 'lg';
  colIndex?: number;
}

/**
 * MediaCard — Apenas logo + release no poster. Clique abre página de detalhes.
 * Botões (Assistir, Adicionar à lista, Assistir depois) ficam na página de detalhes.
 */
const MediaCard: React.FC<MediaCardProps> = React.memo(({ media, onClick, size = 'md', colIndex = 0 }) => {
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [logoError, setLogoError] = useState(false);
  const [backdropUrl, setBackdropUrl] = useState<string | null>(null);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const hoverTimeoutRef = useRef<number | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  // Reset logoError ao trocar de media
  useEffect(() => {
    setLogoError(false);
  }, [media.id, media.tmdb_id]);

  // Usar logo_url do media (banco) imediatamente quando disponível
  useEffect(() => {
    if (media.logo_url) setLogoUrl(media.logo_url);
  }, [media.logo_url]);

  // Card ativo = hover (mouse) OU focus (D-Pad controle remoto)
  const isActive = isHovered || isFocused;
  const poster = getMediaPoster(media);

  // Card sizing — 40% menor (como Kids), mantém proporção
  const cardWidth = 114;   // 190 * 0.6
  const cardHeight = 171;  // 285 * 0.6
  const expandedWidth = Math.round(cardHeight * 16 / 9);

  // ─── Preload: Trailer + Logo + Backdrop + POSTER FIX ───────────────────────
  const preloadContent = useCallback(async () => {
    if (hasLoaded) return;
    try {
      let tmdbId = media.tmdb_id && media.tmdb_id > 0 ? media.tmdb_id : null;

      // Se não tem tmdb_id, buscar pelo título no TMDB
      if (!tmdbId && media.title) {
        const searchType = media.type === 'series' ? 'tv' : 'movie';
        const searchRes = await fetch(
          `https://api.themoviedb.org/3/search/${searchType}?query=${encodeURIComponent(media.title)}&language=pt-BR`,
          { headers: { Authorization: `Bearer ${import.meta.env.VITE_TMDB_READ_TOKEN}` } }
        );
        const searchData = await searchRes.json();
        if (searchData.results && searchData.results.length > 0) {
          tmdbId = searchData.results[0].id;
        }
      }

      if (!tmdbId) { setHasLoaded(true); return; }

      // Auto-Cura: se o ID falhar, tmdbSync corrige no banco automaticamente
      const details = await tmdbSync.getOrFixDetails(
        { ...media, tmdb_id: tmdbId },
        media.type === 'series' ? 'tv' : 'movie'
      ) || await getMediaDetailsByID(tmdbId, media.type);
      setHasLoaded(true);
      if (!details) return;

      if (details.logo) setLogoUrl(details.logo);
      else if (!media.logo_url) setLogoUrl(null);
      setLogoError(false);
      if (details.backdrop) setBackdropUrl(details.backdrop);

      // FIX: Se o poster atual for placeholder, tentar atualizar com o do TMDB
      if (poster === 'data:image/svg+xml;base64,...' || !poster || poster.includes('undefined')) {
        if (details.poster) {
          // Atualizar visualmente (local override seria ideal, mas por agora dependemos do media prop ou refresh)
          // Aqui apenas garantimos que dados novos estão disponíveis para próxima renderização se o pai atualizar
        }
      }
    } catch {
      setHasLoaded(true);
    }
  }, [media.tmdb_id, media.type, media.title, hasLoaded, poster]);

  const handleMouseEnter = useCallback(() => {
    hoverTimeoutRef.current = window.setTimeout(() => {
      setIsHovered(true);
      preloadContent();
    }, 400);
  }, [preloadContent]);

  const handleMouseLeave = useCallback(() => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    setIsHovered(false);
  }, []);

  const handleFocus = useCallback(() => setIsFocused(true), []);
  const handleBlur = useCallback(() => setIsFocused(false), []);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      playSelectSound();
      onClick();
    }
  }, [onClick]);

  // Cleanup
  useEffect(() => {
    return () => {
      if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    };
  }, []);

  return (
    <div
      ref={cardRef}
      className={`relative flex-shrink-0 outline-none rounded-2xl ${isActive ? 'z-50' : ''}`}
      data-nav-media-card
      style={{
        width: isActive ? `${expandedWidth}px` : `${cardWidth}px`,
        height: `${cardHeight}px`,
        transition: 'all 300ms cubic-bezier(0.22, 1, 0.36, 1)',
        transformOrigin: 'top left',
      }}
      tabIndex={0}
      data-nav-item
      data-nav-col={colIndex}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
    >
      <motion.div
        layout
        className={`absolute top-0 left-0 h-full bg-[#0a0a0c] rounded-2xl overflow-hidden cursor-pointer
          ${isActive
            ? 'shadow-[0_0_0_2px_rgba(255,255,255,0.35),0_0_20px_rgba(255,255,255,0.08),0_12px_40px_rgba(0,0,0,0.8)] z-50'
            : 'shadow-[0_4px_16px_rgba(0,0,0,0.5)]'
          }
          transition-all duration-150 ease-out`}
        style={{ width: isActive ? expandedWidth : cardWidth, height: cardHeight }}
        onClick={onClick}
      >
        {/* ═══ POSTER visionOS (Estado Retraído) ═══ */}
        <div className={`absolute inset-0 transition-opacity duration-300 ${isActive ? 'opacity-0' : 'opacity-100'}`}>
          {/* Glass frame container */}
          <div className="absolute inset-0 rounded-2xl overflow-hidden">
            <img
              src={poster}
              alt={media.title}
              className="w-full h-full object-cover"
              loading="lazy"
              onLoad={() => setImageLoaded(true)}
            />
            {!imageLoaded && <div className="absolute inset-0 bg-white/5 animate-pulse" />}
            {/* Gradiente sutil na base */}
            <div className="absolute inset-x-0 bottom-0 h-2/5 bg-linear-to-t from-black/80 via-black/30 to-transparent" />
          </div>
          {/* Subtle dark border — cinematic frame */}
          <div className="absolute inset-0 rounded-2xl ring-1 ring-inset ring-white/[0.08] pointer-events-none" />
          <div className="absolute inset-0 rounded-2xl border border-white/[0.04] pointer-events-none" />
        </div>

        {/* Focus ring (TV) */}
        {isFocused && (
          <div className="absolute inset-0 rounded-2xl ring-2 ring-inset ring-white/35 pointer-events-none z-30" />
        )}

        {/* ═══ EXPANDIDO (Focus/Hover) — Apenas logo + release. Clique abre detalhes. ═══ */}
        <AnimatePresence>
          {isActive && (
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 flex flex-col justify-end rounded-2xl"
            >
              {/* Backdrop cinematic */}
              <div className="absolute inset-0 w-full h-full bg-black overflow-hidden">
                <img
                  src={backdropUrl || media.backdrop || poster}
                  alt={media.title}
                  className="absolute inset-0 w-full h-full object-cover object-top opacity-70"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-transparent z-10" />
                <div className="absolute inset-0 bg-gradient-to-r from-black/60 to-transparent z-10" />
              </div>

              {/* Logo + release */}
              <div className="relative z-30 p-4 pb-3 flex flex-col justify-end gap-1">
                <div className="flex items-end gap-2">
                  {logoUrl && !logoError ? (
                    <img
                      src={logoUrl}
                      alt={media.title}
                      className="max-h-[36px] max-w-[60%] object-contain drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]"
                      onError={() => setLogoError(true)}
                    />
                  ) : (
                    <h3 className="text-[16px] font-black uppercase tracking-tight text-[#f0f0f0] drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)] line-clamp-1 leading-tight">
                      {media.title}
                    </h3>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
});

MediaCard.displayName = 'MediaCard';
export default MediaCard;
