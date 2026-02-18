import React, { useState } from 'react';
import { GlassPanel } from '../../../../components/GlassPanel';
import { VisionKeyboard } from '../components/VisionKeyboard';

interface ParentalControlSubViewProps {
    setCurrentSubView: (view: string | null) => void;
    // If we need to persist to parent/server, we should add props or call API
    initialRating?: string;
    initialPin?: string;
}

export const ParentalControlSubView: React.FC<ParentalControlSubViewProps> = ({ setCurrentSubView, initialRating = '14+', initialPin = '' }) => {
    const [parentalPin, setParentalPin] = useState(initialPin);
    const [selectedParentalRating, setSelectedParentalRating] = useState(initialRating);

    const handleKeyClick = (key: string) => {
        if (parentalPin.length < 4 && /^\d+$/.test(key)) setParentalPin(p => p + key);
    };

    const handleBackspace = () => {
        setParentalPin(p => p.slice(0, -1));
    };

    const handleSave = () => {
        localStorage.setItem('redx_parental_rating', selectedParentalRating);
        localStorage.setItem('redx_parental_pin', parentalPin);
        setCurrentSubView(null);
    }

    return (
        <div className="space-y-12 animate-in fade-in slide-in-from-right-5 duration-500">
            <div className="flex items-center gap-6 mb-8">
                <button onClick={() => setCurrentSubView(null)} className="w-12 h-12 vision-btn rounded-full flex items-center justify-center text-white/60 hover:text-white">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M15 19l-7-7 7-7" /></svg>
                </button>
                <div className="space-y-1">
                    <h2 className="text-4xl md:text-7xl font-black tracking-tighter">Controle Parental</h2>
                    <p className="text-[10px] font-black uppercase tracking-[0.5em] text-red-600/60">Segurança para toda a família</p>
                </div>
            </div>

            <div className="w-full max-w-4xl mx-auto space-y-12">
                <GlassPanel className="p-12! rounded-[3rem]! border border-white/10 space-y-12 shadow-3xl">
                    <div className="space-y-6">
                        <p className="text-[10px] font-black uppercase tracking-[0.4em] text-white/30 ml-4">LIMITE DE CLASSIFICAÇÃO ETÁRIA</p>
                        <div className="flex flex-wrap gap-4">
                            {['L', '10+', '12+', '14+', '16+', '18+'].map(rating => (
                                <button
                                    key={rating}
                                    onClick={() => setSelectedParentalRating(rating)}
                                    className={`w-16 h-16 rounded-2xl flex items-center justify-center text-xl font-black transition-all border-4 ${selectedParentalRating === rating ? 'bg-red-600 border-white scale-110 shadow-2xl' : 'bg-white/5 border-transparent opacity-40 hover:opacity-100'}`}
                                >
                                    {rating}
                                </button>
                            ))}
                        </div>
                        <p className="text-xs text-white/40 font-light leading-relaxed italic">"Conteúdos acima de {selectedParentalRating} exigirão o PIN de acesso."</p>
                    </div>

                    <div className="pt-8 border-t border-white/5 space-y-6">
                        <div className="flex items-center justify-between">
                            <p className="text-[10px] font-black uppercase tracking-[0.4em] text-white/30 ml-4">PIN DE ACESSO</p>
                            <span className="text-[8px] font-black uppercase text-red-500 tracking-widest">{parentalPin.length}/4 DÍGITOS</span>
                        </div>
                        <div className="flex gap-4 justify-center">
                            {[0, 1, 2, 3].map(i => (
                                <div key={i} className={`w-12 h-16 rounded-2xl border flex items-center justify-center text-2xl font-black transition-all ${parentalPin[i] ? 'bg-red-600/20 border-red-600 text-white scale-110' : 'bg-white/5 border-white/10 text-white/10'}`}>
                                    {parentalPin[i] ? '•' : ''}
                                </div>
                            ))}
                        </div>
                    </div>

                    <button onClick={handleSave} className="w-full vision-btn py-6 rounded-3xl font-black text-[11px] uppercase tracking-widest bg-red-600 text-white shadow-3xl hover:scale-[1.02]">SALVAR CONFIGURAÇÕES</button>
                </GlassPanel>

                <div className="pt-4 animate-in slide-in-from-bottom-10 duration-700">
                    <VisionKeyboard
                        onKeyClick={handleKeyClick}
                        onBackspace={handleBackspace}
                    />
                </div>
            </div>
        </div>
    );
};
