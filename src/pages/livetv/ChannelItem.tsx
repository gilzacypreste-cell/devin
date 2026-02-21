import React, { memo, useEffect, useRef } from 'react';
import { Channel } from '@/types';
import { getCurrentProgramme, formatTime, getProgrammeProgress } from '@/services/epgService';
import { playSelectSound } from '@/utils/soundEffects';

interface ChannelItemProps {
    channel: Channel;
    index: number;
    isFocused: boolean;
    isSelected: boolean;
    epgReady: boolean;
    onSelect: (channel: Channel) => void;
    onFocus: (index: number) => void;
}

const ChannelItem: React.FC<ChannelItemProps> = memo(({ channel, index, isFocused, isSelected, epgReady, onSelect, onFocus }) => {
    const btnRef = useRef<HTMLButtonElement>(null);
    useEffect(() => {
        if (isFocused) btnRef.current?.focus();
    }, [isFocused]);

    return (
        <button
            ref={btnRef}
            data-nav-item
            data-nav-col={index}
            tabIndex={0}
            onClick={() => onSelect(channel)}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    playSelectSound();
                    onSelect(channel);
                }
            }}
            onFocus={() => onFocus(index)}
            onMouseEnter={() => onFocus(index)}
            className={`w-full group flex items-center gap-3.5 rounded-2xl transition-all duration-300 relative focus:outline-none focus:ring-2 focus:ring-white/35 focus:ring-offset-2 focus:ring-offset-black/80
    ${isFocused
                ? 'scale-[1.02] z-10'
                : 'hover:scale-[1.01]'}`}
            style={{
                padding: '12px 14px',
                background: isFocused
                    ? 'rgba(255, 255, 255, 0.12)'
                    : 'rgba(255, 255, 255, 0.04)',
                backdropFilter: 'blur(20px)',
                WebkitBackdropFilter: 'blur(20px)',
                border: isFocused
                    ? '1px solid rgba(255, 255, 255, 0.25)'
                    : '1px solid rgba(255, 255, 255, 0.06)',
                boxShadow: isFocused
                    ? '0 8px 32px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.12), 0 0 0 1px rgba(229,9,20,0.3)'
                    : '0 2px 12px rgba(0,0,0,0.2)',
                borderRadius: '16px',
            }}
        >
            <div className={`w-8 text-center shrink-0 transition-colors duration-200 ${isFocused ? 'text-[#E50914]' : 'text-[#E50914]/40'}`}>
                <span className="text-[11px] font-black tabular-nums">{100 + index + 1}</span>
            </div>

            <div
                className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0 transition-all duration-300 overflow-hidden"
                style={{
                    background: isFocused ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.06)',
                    border: isFocused ? '1px solid rgba(255,255,255,0.2)' : '1px solid rgba(255,255,255,0.08)',
                    boxShadow: isFocused ? '0 4px 16px rgba(0,0,0,0.4)' : '0 2px 8px rgba(0,0,0,0.2)',
                    transform: isFocused ? 'scale(1.08)' : 'scale(1)',
                }}
            >
                {channel.logo ? (
                    <img
                        src={channel.logo}
                        alt=""
                        className="w-8 h-8 object-contain drop-shadow-[0_1px_4px_rgba(255,255,255,0.1)]"
                        onError={e => {
                            const el = e.target as HTMLImageElement;
                            el.style.display = 'none';
                            const fb = el.nextElementSibling as HTMLElement;
                            if (fb) fb.style.display = 'flex';
                        }}
                    />
                ) : null}
                <span
                    className="text-[10px] font-black text-white/50"
                    style={{ display: channel.logo ? 'none' : 'flex', alignItems: 'center', justifyContent: 'center' }}
                >
                    {channel.name.substring(0, 2).toUpperCase()}
                </span>
            </div>

            <div className="flex-1 text-left overflow-hidden min-w-0">
                <div className={`text-[12px] font-extrabold uppercase tracking-tight truncate transition-colors duration-200 ${isFocused ? 'text-white' : 'text-white/75'}`}>
                    {channel.name}
                </div>
                {(() => {
                    const prog = epgReady ? getCurrentProgramme(channel.name) : null;
                    if (prog) {
                        return (
                            <div className="mt-0.5">
                                <div className={`text-[9px] font-semibold truncate transition-colors duration-200 ${isFocused ? 'text-white/55' : 'text-white/30'}`}>
                                    {formatTime(prog.start)} {prog.title}
                                </div>
                                <div className="w-full h-[2px] mt-1 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.06)' }}>
                                    <div
                                        className="h-full rounded-full transition-all duration-1000"
                                        style={{
                                            width: `${getProgrammeProgress(prog)}%`,
                                            background: 'linear-gradient(90deg, #E50914, rgba(229,9,20,0.4))',
                                        }}
                                    />
                                </div>
                            </div>
                        );
                    }
                    return (
                        <div className={`text-[9px] font-bold uppercase tracking-wider truncate mt-0.5 transition-colors duration-200 ${isFocused ? 'text-white/40' : 'text-white/25'}`}>
                            {channel.category}
                        </div>
                    );
                })()}
            </div>

            {isSelected && !isFocused && (
                <div className="flex items-center gap-1 shrink-0">
                    <div className="w-1.5 h-1.5 rounded-full bg-[#E50914] shadow-[0_0_6px_rgba(229,9,20,0.5)] animate-pulse" />
                </div>
            )}
        </button>
    );
});

export default ChannelItem;
