import React, { memo } from 'react';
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
    focusedIndex,
    selectedChannel,
    epgReady,
    onSelectChannel,
    setFocusedIndex,
    listRef
}) => {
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
                        onClick={() => setShowChannelGuide(true)}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); playSelectSound(); setShowChannelGuide(true); } }}
                        tabIndex={0}
                        className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] border border-white/[0.08] text-[8px] font-black uppercase tracking-widest text-white/40 hover:bg-white/[0.12] hover:text-white transition-all flex items-center gap-1.5 shrink-0 focus:outline-none focus:ring-2 focus:ring-[#E50914] focus:bg-white/[0.12] focus:text-white"
                    >
                        <BookOpen size={11} /> Guia
                    </button>
                </div>

                <div className="relative group">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-white/20 group-focus-within:text-white/40 transition-colors" size={14} />
                    <input
                        type="text"
                        placeholder="Buscar..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full bg-white/[0.04] border border-white/[0.08] rounded-xl py-2 pl-9 pr-3 text-xs focus:outline-none focus:ring-1 focus:ring-white/20 focus:bg-white/[0.08] transition-all font-medium text-white placeholder-white/20"
                    />
                </div>
            </div>

            <div ref={listRef} className="flex-1 overflow-y-auto px-3 pb-4 space-y-2.5 hide-scrollbar">
                {filteredChannels.map((channel, idx) => (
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
                ))}
            </div>
        </div>
    );
};

export default memo(ChannelList);
