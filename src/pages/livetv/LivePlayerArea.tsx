import React, { memo, useRef, useEffect } from 'react';
import LiveTVVideo from '@/components/LiveTVVideo';
import { Channel } from '@/types';
import { Radio } from 'lucide-react';

interface LivePlayerAreaProps {
    selectedChannel: Channel | null;
    isMenuOpen: boolean;
    showVinheta?: boolean;
    onVinhetaEnd?: () => void;
}

const LivePlayerArea: React.FC<LivePlayerAreaProps> = ({ selectedChannel, isMenuOpen, onVinhetaEnd }) => {
    const playerRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const el = playerRef.current;
        if (!el) return;
        if (isMenuOpen) el.setAttribute('inert', '');
        else el.removeAttribute('inert');
    }, [isMenuOpen]);

    const PlayerContent = React.useMemo(() => {
        if (!selectedChannel) {
            return (
                <div className="w-full h-full bg-zinc-950 flex items-center justify-center">
                    <Radio size={80} className="text-zinc-800 animate-pulse" />
                </div>
            );
        }

        const m3u8Url = selectedChannel.stream_url;
        const ytMatch = m3u8Url.match(/(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);

        if (ytMatch) {
            const videoId = ytMatch[1];
            return (
                <iframe
                    key={m3u8Url}
                    src={`https://www.youtube.com/embed/${videoId}?autoplay=1&mute=0&rel=0&modestbranding=1&showinfo=0`}
                    className="absolute inset-0 w-full h-full min-w-full min-h-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                    title={selectedChannel.name}
                    tabIndex={-1}
                />
            );
        }

        return (
            <LiveTVVideo
                streamUrl={m3u8Url}
                channelName={selectedChannel.name}
                onStreamReady={onVinhetaEnd}
            />
        );
    }, [selectedChannel?.stream_url, selectedChannel?.name, selectedChannel?.logo]);

    const Overlay = React.useMemo(() => {
        if (!selectedChannel) return null;
        if (selectedChannel.stream_url) return null;

        return (
            <>
                {selectedChannel.logo && (
                    <>
                        <div className="absolute inset-0 flex items-center justify-center opacity-20 blur-2xl">
                            <img src={selectedChannel.logo} alt="" className="w-1/2 h-1/2 object-contain" onError={e => (e.target as HTMLElement).style.display = 'none'} />
                        </div>
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10">
                            <img src={selectedChannel.logo} alt="" className="h-40 w-auto mx-auto mb-8 object-contain drop-shadow-[0_0_50px_rgba(229,9,20,0.5)]" onError={e => (e.target as HTMLElement).style.display = 'none'} />
                        </div>
                    </>
                )}
                {!selectedChannel.logo && (
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10">
                        <span className="text-6xl font-black text-white/30">{selectedChannel.name.substring(0, 2).toUpperCase()}</span>
                    </div>
                )}
                <div className="absolute bottom-24 left-1/2 -translate-x-1/2 z-10 flex items-center justify-center gap-4 text-white/40">
                    <div className="w-2 h-2 rounded-full bg-red-600 animate-pulse" />
                    <span className="text-xs font-black uppercase tracking-[0.3em]">Conectando ao Stream...</span>
                </div>
            </>
        );
    }, [selectedChannel]);

    return (
        <div ref={playerRef} className="absolute inset-0 z-0 w-full h-full min-w-full min-h-full">
            <div className="absolute inset-0 w-full h-full bg-black">
                {PlayerContent}
                {Overlay}
                <div className="absolute inset-0 bg-linear-to-t from-black via-transparent to-black/40" />
            </div>
            <div className={`absolute inset-0 bg-black/60 transition-opacity duration-1000 ${isMenuOpen ? 'opacity-100' : 'opacity-0'}`} />
            <div className={`absolute inset-0 bg-linear-to-r from-black/90 via-black/40 to-transparent transition-opacity duration-1000 ${isMenuOpen ? 'opacity-100' : 'opacity-0'}`} />
        </div>
    );
};

export default memo(LivePlayerArea);
