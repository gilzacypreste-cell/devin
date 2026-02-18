import React from 'react';
import { GlassPanel } from '../../../../components/GlassPanel';
import { playSelectSound } from '../../../../utils/soundEffects';

interface SettingsCardProps {
    title: string;
    description?: string;
    icon: React.ReactNode;
    badge?: string;
    onClick?: () => void;
    accent?: boolean;
}

export const SettingsCard: React.FC<SettingsCardProps> = ({ title, description, icon, badge, onClick, accent }) => (
    <GlassPanel
        className={`py-6! px-8! hover:bg-white/5 transition-all cursor-pointer group rounded-[2.5rem]! border ${accent ? 'border-red-600/30' : 'border-white/5'} flex items-center justify-between outline-none focus-within:ring-2 focus-within:ring-[#E50914]`}
        onClick={() => { playSelectSound(); onClick?.(); }}
        tabIndex={0}
        onKeyDown={(e: React.KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); playSelectSound(); onClick?.(); } }}
    >
        <div className="flex items-center gap-6">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-xl ${accent ? 'bg-red-600 text-white' : 'bg-white/10 text-white/60 group-hover:text-white transition-colors'}`}>
                {icon}
            </div>
            <div>
                <h5 className="text-lg font-black tracking-tight flex items-center gap-3">
                    {title}
                    {badge && <span className="text-[8px] font-black uppercase tracking-[0.2em] text-red-500 bg-red-600/10 px-2 py-0.5 rounded-md">{badge}</span>}
                </h5>
                {description && <p className="text-xs text-white/40 font-light leading-relaxed">{description}</p>}
            </div>
        </div>
        <svg className="w-4 h-4 text-white/10 group-hover:text-white transition-all transform group-hover:translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M9 5l7 7-7 7" /></svg>
    </GlassPanel>
);
