import React, { memo, useRef, useEffect } from 'react';
import { Play, BookOpen, MonitorPlay } from 'lucide-react';
import { Channel } from '@/types';
import { getCurrentProgramme, getNextProgramme, getChannelSchedule, formatTime, getProgrammeProgress, hasEPG } from '@/services/epgService';
import { playSelectSound } from '@/utils/soundEffects';

interface EPGPanelProps {
    selectedChannel: Channel;
    epgReady: boolean;
    setShowChannelGuide: (v: boolean) => void;
    focusedButtonIndex?: number; // 0 = Guia Completo, 1 = Qualidade
}

const EPGPanel: React.FC<EPGPanelProps> = ({ selectedChannel, epgReady, setShowChannelGuide, focusedButtonIndex = 0 }) => {
    const guiaBtnRef = useRef<HTMLButtonElement>(null);
    const qualidadeBtnRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        const ref = focusedButtonIndex === 0 ? guiaBtnRef : qualidadeBtnRef;
        ref.current?.focus();
    }, [focusedButtonIndex]);
    return (
        <div className="flex-1 flex items-center justify-center animate-in fade-in slide-in-from-left-10 duration-1000">
            <div className="max-w-lg w-full bg-linear-to-br from-white/[0.07] to-white/[0.02] backdrop-blur-2xl p-6 rounded-[1.5rem] border border-white/[0.12] space-y-4 shadow-[0_8px_60px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.08)] scale-[0.8] origin-center">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                        <div className="bg-white/[0.12] backdrop-blur-2xl border border-white/[0.18] px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest flex items-center gap-2 shadow-[0_2px_12px_rgba(255,255,255,0.06)]">
                            <Play size={10} fill="currentColor" /> Assistindo Agora
                        </div>
                        <span className="px-2.5 py-1 bg-white/[0.06] rounded-lg border border-white/[0.08] text-[8px] font-bold uppercase tracking-wider text-white/50">{selectedChannel.category}</span>
                    </div>
                    <span className="text-[8px] text-white/30 font-bold uppercase tracking-widest">UHD 4K</span>
                </div>

                <div className="flex items-center gap-4 py-1">
                    <div className="w-16 h-16 rounded-2xl p-2.5 flex items-center justify-center overflow-hidden shrink-0 bg-white/[0.08] backdrop-blur-2xl border border-white/[0.12] shadow-[0_4px_20px_rgba(0,0,0,0.3),inset_0_1px_0_rgba(255,255,255,0.1)]">
                        {selectedChannel.logo ? (
                            <img
                                src={selectedChannel.logo}
                                alt=""
                                className="w-full h-full object-contain drop-shadow-[0_2px_10px_rgba(255,255,255,0.12)]"
                                onError={e => {
                                    const el = e.target as HTMLImageElement;
                                    el.style.display = 'none';
                                    const fb = el.nextElementSibling as HTMLElement;
                                    if (fb) fb.style.display = 'flex';
                                }}
                            />
                        ) : null}
                        <span
                            className="text-lg font-black text-white/50"
                            style={{ display: selectedChannel.logo ? 'none' : 'flex', alignItems: 'center', justifyContent: 'center' }}
                        >
                            {selectedChannel.name.substring(0, 2).toUpperCase()}
                        </span>
                    </div>
                    <div>
                        <h1 className="text-2xl md:text-3xl font-black italic tracking-tighter uppercase text-white leading-none drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)]">
                            {selectedChannel.name}
                        </h1>
                        <div className="h-0.5 w-12 bg-linear-to-r from-white/30 to-transparent mt-2 rounded-full" />
                    </div>
                </div>

                <div className="w-full max-w-[560px] mx-auto">
                    <div className="rounded-2xl border border-white/[0.12] bg-white/[0.05] backdrop-blur-2xl p-4 shadow-[0_8px_32px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)]">
                        <div className="flex items-center gap-2 mb-2">
                            {selectedChannel.logo ? (
                                <img
                                    src={selectedChannel.logo}
                                    alt=""
                                    className="w-6 h-6 object-contain rounded"
                                    onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
                                />
                            ) : (
                                <span className="w-6 h-6 flex items-center justify-center rounded bg-white/10 text-[8px] font-bold text-white/50">
                                    {selectedChannel.name.substring(0, 2).toUpperCase()}
                                </span>
                            )}
                            <span className="text-sm font-black italic tracking-tight uppercase text-white">{selectedChannel.name}</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-[#E50914] uppercase tracking-widest">Programação</span>
                            <div className="h-px flex-1 bg-linear-to-r from-[#E50914]/30 to-transparent" />
                            {epgReady && hasEPG(selectedChannel.name) && (
                                <span className="text-[7px] font-bold text-[#E50914]/70 uppercase tracking-widest flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-[#E50914]/70 animate-pulse" />EPG</span>
                            )}
                        </div>

                        {(() => {
                            if (!epgReady) {
                                return (
                                    <div className="mt-3 p-3 rounded-xl border border-white/[0.06] bg-white/[0.04] backdrop-blur-2xl">
                                        <div className="flex items-center gap-2 text-white/40 text-xs">
                                            <div className="w-3 h-3 border-2 border-white/20 border-t-white/50 rounded-full animate-spin" />
                                            Carregando guia de programação...
                                        </div>
                                    </div>
                                );
                            }

                            const currentProg = getCurrentProgramme(selectedChannel.name);
                            const nextProg = getNextProgramme(selectedChannel.name);
                            const schedule = getChannelSchedule(selectedChannel.name, 8);

                            if (!currentProg && schedule.length === 0) {
                                return (
                                    <div className="mt-3 p-3 rounded-xl border border-white/[0.06] bg-white/[0.04] backdrop-blur-2xl">
                                        <h3 className="text-sm font-black uppercase text-white/80 mb-1">Sem grade disponível</h3>
                                        <p className="text-xs text-white/40 font-medium italic leading-relaxed">
                                            Transmissão do canal {selectedChannel.name} com tecnologia Redflix.
                                        </p>
                                    </div>
                                );
                            }

                            return (
                                <div className="mt-3 grid grid-cols-[1fr_1.1fr] gap-3">
                                    <div className="flex flex-col gap-3">
                                        {currentProg ? (
                                            <div className="p-4 rounded-xl border border-white/[0.12] bg-linear-to-br from-white/[0.08] to-white/[0.03] backdrop-blur-2xl space-y-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_4px_24px_rgba(0,0,0,0.3)] overflow-hidden h-full">
                                                <div className="flex items-center gap-2">
                                                    <div className="flex items-center gap-1.5 px-2.5 py-1 bg-white/[0.15] backdrop-blur-2xl border border-white/[0.2] rounded-lg text-[8px] font-black uppercase tracking-widest shadow-[0_2px_8px_rgba(255,255,255,0.04)]">
                                                        <Play size={8} fill="currentColor" /> Agora
                                                    </div>
                                                    <span className="text-[9px] text-white/40 font-bold">
                                                        {formatTime(currentProg.start)} - {formatTime(currentProg.stop)}
                                                    </span>
                                                    {currentProg.isLive && (
                                                        <span className="text-[8px] text-emerald-400/60 font-black uppercase animate-pulse flex items-center gap-1"><span className="w-1 h-1 rounded-full bg-emerald-400/60" />AO VIVO</span>
                                                    )}
                                                </div>
                                                <h3 className="text-sm md:text-base font-black uppercase text-white leading-tight tracking-tight line-clamp-2">{currentProg.title}</h3>
                                                <div className="mt-auto space-y-1 pt-1">
                                                    <div className="w-full h-[3px] rounded-full bg-white/[0.06] overflow-hidden">
                                                        <div
                                                            className="h-full bg-linear-to-r from-white/50 via-white/40 to-white/20 rounded-full transition-all duration-1000 shadow-[0_0_8px_rgba(255,255,255,0.15)]"
                                                            style={{ width: `${getProgrammeProgress(currentProg)}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="p-4 rounded-xl border border-white/[0.06] bg-white/[0.04] backdrop-blur-2xl">
                                                <h3 className="text-sm font-black uppercase text-white/80 mb-1">Sem programa atual</h3>
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex flex-col gap-3">
                                        {nextProg && (
                                            <div className="p-3.5 rounded-xl border border-white/[0.07] bg-white/[0.04] backdrop-blur-xl overflow-hidden">
                                                <div className="flex items-center gap-2 mb-1.5">
                                                    <span className="text-[8px] font-black uppercase tracking-widest text-white/35">A seguir</span>
                                                    <span className="text-[9px] text-white/25 font-bold">{formatTime(nextProg.start)}</span>
                                                </div>
                                                <h4 className="text-xs font-bold text-white/70 truncate">{nextProg.title}</h4>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })()}
                    </div>
                </div>

                <div className="flex gap-2.5 pt-1">
                    <button
                        ref={guiaBtnRef}
                        data-epg-button="0"
                        tabIndex={0}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); playSelectSound(); setShowChannelGuide(true); } }}
                        className={`px-4 py-2.5 rounded-xl flex items-center gap-2 text-[9px] font-black uppercase tracking-widest border backdrop-blur-xl transition-all duration-300 shadow-[0_2px_12px_rgba(0,0,0,0.2)] focus:outline-none focus:ring-2 focus:ring-white/35 ${focusedButtonIndex === 0 ? 'bg-white/[0.12] border-white/[0.2]' : 'bg-white/[0.06] border-white/[0.08] hover:bg-white/[0.12] hover:border-white/[0.15]'}`}
                    >
                        <BookOpen size={13} /> Guia Completo
                    </button>
                    <button
                        ref={qualidadeBtnRef}
                        data-epg-button="1"
                        tabIndex={0}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); playSelectSound(); } }}
                        className={`px-4 py-2.5 rounded-xl flex items-center gap-2 text-[9px] font-black uppercase tracking-widest border backdrop-blur-xl transition-all duration-300 shadow-[0_2px_12px_rgba(0,0,0,0.2)] focus:outline-none focus:ring-2 focus:ring-white/35 ${focusedButtonIndex === 1 ? 'bg-white/[0.12] border-white/[0.2]' : 'bg-white/[0.06] border-white/[0.08] hover:bg-white/[0.12] hover:border-white/[0.15]'}`}
                    >
                        <MonitorPlay size={13} /> Qualidade
                    </button>
                </div>
            </div>
        </div>
    );
};

export default memo(EPGPanel);
