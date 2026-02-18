import React, { useRef, useMemo, useState, useEffect } from 'react';
import { Media } from '../types';
import MediaCard from './MediaCard';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { deduplicateMedia, getMediaPoster, PLACEHOLDER_POSTER } from '../utils/mediaUtils';

interface MediaRowProps {
    title: string;
    items: Media[];
    onSelect: (media: Media) => void;
    onPlay?: (media: Media) => void;
    showProgress?: boolean;
    rowIndex?: number;
}

const INITIAL_SLICE = 10; // Renderizar apenas os primeiros 10 itens (TV Box 1-2 GB RAM)
const SLICE_INCREMENT = 10; // Carregar mais 10 por vez ao scrollar

const MediaRow: React.FC<MediaRowProps> = React.memo(({ title, items, onSelect, onPlay, showProgress, rowIndex = 0 }) => {
    const rowRef = useRef<HTMLDivElement>(null);
    const sectionRef = useRef<HTMLDivElement>(null);
    const sentinelRef = useRef<HTMLDivElement>(null);
    // Primeiras 3 linhas sempre visíveis para evitar pular itens ao navegar com seta
    const [isVisible, setIsVisible] = useState(rowIndex <= 3);
    const [visibleCount, setVisibleCount] = useState(INITIAL_SLICE);

    // Lazy rendering: only render content when row is near viewport
    useEffect(() => {
        if (!sectionRef.current) return;
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setIsVisible(true);
                    observer.disconnect();
                }
            },
            { rootMargin: '600px' } // Pre-load 600px before visible (TV Box: nav rápida)
        );
        observer.observe(sectionRef.current);
        return () => observer.disconnect();
    }, []);

    // TV Box: forçar renderização quando spatial nav foca esta row
    // Se o elemento recebe focus mas ainda não renderizou itens, ativar imediatamente
    useEffect(() => {
        if (isVisible || !sectionRef.current) return;
        const el = sectionRef.current;
        const handleFocusIn = () => { setIsVisible(true); };
        el.addEventListener('focusin', handleFocusIn);
        return () => el.removeEventListener('focusin', handleFocusIn);
    }, [isVisible]);

    // Deduplicate and filter invalid items
    const validItems = useMemo(() => {
        const deduped = deduplicateMedia(items);
        return deduped.filter(m => {
            const poster = getMediaPoster(m);
            return poster !== PLACEHOLDER_POSTER || m.backdrop;
        });
    }, [items]);

    // Slice rendering: expandir ao atingir o sentinel
    useEffect(() => {
        if (!isVisible || !sentinelRef.current || visibleCount >= validItems.length) return;
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setVisibleCount(prev => Math.min(prev + SLICE_INCREMENT, validItems.length));
                }
            },
            { root: rowRef.current, rootMargin: '200px' }
        );
        observer.observe(sentinelRef.current);
        return () => observer.disconnect();
    }, [isVisible, visibleCount, validItems.length]);

    // Itens renderizados (fatia atual)
    const renderedItems = useMemo(() => validItems.slice(0, visibleCount), [validItems, visibleCount]);
    const hasMore = visibleCount < validItems.length;

    const scroll = useMemo(() => (direction: 'left' | 'right') => {
        if (rowRef.current) {
            const { scrollLeft, clientWidth } = rowRef.current;
            const scrollTo = direction === 'left'
                ? scrollLeft - clientWidth * 0.8
                : scrollLeft + clientWidth * 0.8;
            rowRef.current.scrollTo({ left: scrollTo, behavior: 'smooth' });
        }
    }, []);

    // Don't render empty rows
    if (validItems.length === 0) return null;

    return (
        <section ref={sectionRef} data-nav-row={rowIndex} className="px-[72px] relative group mt-8 overflow-visible min-h-[340px]">
            <h2 className="text-3xl font-bold mb-6 flex items-center gap-4 text-[#f0f0f0]">
                {title}
                <div className="h-px flex-1 bg-linear-to-r from-[rgba(180,30,30,0.25)] to-transparent" />
            </h2>

            <div className="relative overflow-visible">
                {/* Navigation Buttons */}
                <button
                    onClick={() => scroll('left')}
                    className="absolute left-[-44px] top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-[rgba(18,18,22,0.85)] border border-[rgba(255,255,255,0.08)] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-150 z-20 hover:bg-[rgba(30,30,36,0.9)] active:scale-95 text-[#f0f0f0]"
                    aria-label="Scroll Left"
                    tabIndex={-1}
                >
                    <ChevronLeft className="w-6 h-6" />
                </button>

                <button
                    onClick={() => scroll('right')}
                    className="absolute right-[-44px] top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-[rgba(18,18,22,0.85)] border border-[rgba(255,255,255,0.08)] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-150 z-20 hover:bg-[rgba(30,30,36,0.9)] active:scale-95 text-[#f0f0f0]"
                    aria-label="Scroll Right"
                    tabIndex={-1}
                >
                    <ChevronRight className="w-6 h-6" />
                </button>

                <div
                    ref={rowRef}
                    data-nav-scroll
                    className="flex gap-6 overflow-x-auto overflow-y-visible pb-12 pt-2 px-4 -mx-4 scrollbar-hide scroll-smooth"
                    style={{
                        scrollbarWidth: 'none',
                        msOverflowStyle: 'none'
                    }}
                >
                    {isVisible ? renderedItems.map((m, idx) => (
                        <div key={`${m.type}-${m.tmdb_id || m.id}`} className="relative flex-shrink-0">
                            <MediaCard media={m} onClick={() => onSelect(m)} onPlay={onPlay ? () => onPlay(m) : undefined} colIndex={idx} />
                            {showProgress && (
                                <div className="absolute bottom-4 left-4 right-4 h-1.5 bg-[rgba(255,255,255,0.1)] rounded-full overflow-hidden">
                                    <div className="h-full bg-[#c41a1a] w-[60%] rounded-full" />
                                </div>
                            )}
                        </div>
                    )) : (
                        /* Placeholder while off-screen */
                        <div style={{ height: '340px', width: '100%' }} className="bg-[rgba(255,255,255,0.03)] rounded-2xl animate-pulse" />
                    )}
                    {/* Sentinel para carregar mais itens sob demanda */}
                    {isVisible && hasMore && (
                        <div ref={sentinelRef} className="flex-shrink-0 w-1 h-1" aria-hidden="true" />
                    )}
                </div>
            </div>
        </section>
    );
});

MediaRow.displayName = 'MediaRow';
export default MediaRow;
