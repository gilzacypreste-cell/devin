import React, { memo, useRef, useEffect } from 'react';
import { BookOpen, Search } from 'lucide-react';
import { Channel } from '@/types';
import ChannelItem from './ChannelItem';
import { playSelectSound } from '@/utils/soundEffects';

interface ChannelListProps {
    filteredChannels: Channel[];
    activeCategoryName: string;
    searchQuery: string;
    setSearchQuery: (q: string) => void;
    setShowChannelGuide: (v: boolean) => void;
    focusArea: 'sidebar' | 'header' | 'channels';
    focusedHeaderIndex: number; // 0 = Guia, 1 = Busca
    focusedIndex: number;
    selectedChannel: Channel | null;
    epgReady: boolean;
    onSelectChannel: (ch: Channel) => void;
    setFocusedIndex: (idx: number) => void;
    listRef: React.RefObject<HTMLDivElement>;
}

const ChannelList: React.FC<ChannelListProps> = ({
    filteredChannels,
    activeCategoryName,
    searchQuery,
    setSearchQuery,
    setShowChannelGuide,
    focusArea,
    focusedHeaderIndex,
    focusedIndex,
    selectedChannel,
    epgReady,
    onSelectChannel,
    setFocusedIndex,
    listRef
}) => {
    const guiaBtnRef = useRef<HTMLButtonElement>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);

    const isGuiaFocused = focusArea === 'header' && focusedHeaderIndex === 0;
    const isSearchFocused = focusArea === 'header' && focusedHeaderIndex === 1;

    useEffect(() => {
        if (isGuiaFocused) guiaBtnRef.current?.focus();
    }, [isGuiaFocused]);
    useEffect(() => {
        if (isSearchFocused) searchInputRef.current?.focus();
    }, [isSearchFocused]);

    return (
        <div className="w-[320px] h-full flex flex-col glass-effect border-r border-white/10 shadow-2xl">
            <div className="p-4 pb-3 space-y-3">
                <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                        <h2 className="text-lg font-black italic tracking-tighter uppercase text-white">Guia de <span className="text-[#E50914]">Canais</span></h2>
                        <div className="flex items-center gap-2 text-white/40 text-[8px] font-bold uppercase tracking-[0.3em]">
                            <div className="w-1.5 h-1.5 rounded-full bg-white/40 animate-pulse" />
                            {activeCategoryName}
                        </div>
                    </div>
                    <button
                        ref={guiaBtnRef}
                        onClick={() => setShowChannelGuide(true)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); playSelectSound(); setShowChannelGuide(true); }
                        }}
                        tabIndex={0}
                        className={`px-2.5 py-1.5 rounded-lg border text-[8px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 shrink-0 focus:outline-none focus:ring-2 focus:ring-white/35 ${isGuiaFocused ? 'bg-white/[0.12] border-white/[0.2] text-white' : 'bg-white/[0.06] border-white/[0.08] text-white/40 hover:bg-white/[0.12] hover:text-white'}`}
                    >
                        <BookOpen size={11} /> Guia
                    </button>
                </div>

                <div className="relative group">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-white/20 group-focus-within:text-white/40 transition-colors" size={14} />
                    <input
                        ref={searchInputRef}
                        data-livetv-search="true"
                        type="text"
                        placeholder="Buscar..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        tabIndex={0}
                        className={`w-full rounded-xl py-2 pl-9 pr-3 text-xs focus:outline-none focus:ring-1 focus:ring-white/20 transition-all font-medium text-white placeholder-white/20 ${isSearchFocused ? 'bg-white/[0.08] border border-white/[0.15]' : 'bg-white/[0.04] border border-white/[0.08]'}`}
                    />
                </div>
            </div>

            <div ref={listRef} className="flex-1 overflow-y-auto px-3 pb-4 space-y-2.5 hide-scrollbar">
                {filteredChannels.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
                        <p className="text-white/50 text-sm font-medium mb-2">Nenhum canal encontrado</p>
                        <p className="text-white/30 text-xs">Verifique a conexão ou filtre por outra categoria.</p>
                    </div>
                ) : (
                    filteredChannels.map((channel, idx) => (
                        <ChannelItem
                            key={channel.name + channel.stream_url}
                            channel={channel}
                            index={idx}
                            isFocused={focusedIndex === idx}
                            isSelected={selectedChannel?.stream_url === channel.stream_url}
                            epgReady={epgReady}
                            onSelect={onSelectChannel}
                            onFocus={setFocusedIndex}
                        />
                    ))
                )}
            </div>
        </div>
    );
};

export default memo(ChannelList);
