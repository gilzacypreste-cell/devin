import React, { useState } from 'react';
import { GlassPanel } from '../../../../components/GlassPanel';
import { VisionKeyboard } from '../components/VisionKeyboard';

interface RedeemCodeSubViewProps {
    setCurrentSubView: (view: string | null) => void;
    // If we want to persist code in parent, pass props. I'll use local state for optimization as planned.
}

export const RedeemCodeSubView: React.FC<RedeemCodeSubViewProps> = ({ setCurrentSubView }) => {
    const [promoCode, setPromoCode] = useState('');

    const handleKeyClick = (key: string) => {
        setPromoCode(p => p + key);
    };

    const handleBackspace = () => {
        setPromoCode(p => p.slice(0, -1));
    };

    return (
        <div className="space-y-12 animate-in fade-in slide-in-from-right-5 duration-500">
            <div className="flex items-center gap-6 mb-8">
                <button onClick={() => setCurrentSubView(null)} className="w-12 h-12 vision-btn rounded-full flex items-center justify-center text-white/60 hover:text-white">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M15 19l-7-7 7-7" /></svg>
                </button>
                <div className="space-y-1">
                    <h2 className="text-4xl md:text-7xl font-black tracking-tighter">Resgatar Código</h2>
                    <p className="text-[10px] font-black uppercase tracking-[0.5em] text-red-600/60">Cartão presente ou voucher promocional</p>
                </div>
            </div>

            <div className="max-w-4xl mx-auto flex flex-col items-center space-y-16 mt-[15vh]">
                <GlassPanel className="w-full p-12! md:p-20! rounded-[4rem]! border-t border-l border-white/20 border-b border-r border-white/5 bg-linear-to-br from-white/10 to-black/40 backdrop-blur-3xl text-center space-y-10 shadow-[0_50px_100px_-20px_rgba(0,0,0,0.5)] overflow-hidden relative group transform transition-all hover:scale-[1.02] duration-500">
                    <div className="absolute inset-0 bg-red-600/5 opacity-0 group-hover:opacity-100 transition-opacity blur-[100px]"></div>
                    <div className="space-y-4 relative z-10">
                        <p className="text-[10px] font-black uppercase tracking-[0.8em] text-white/20">INSIRA SEU CÓDIGO SPATIAL</p>
                        <div className="w-full py-8 text-4xl md:text-7xl font-black tracking-[0.3em] uppercase text-white placeholder:text-white/5 outline-none bg-transparent text-center border-b-2 border-white/10 focus:border-white/35 transition-all h-24 flex items-center justify-center">
                            {promoCode || 'XXXX-XXXX-XXXX'}
                        </div>
                    </div>
                    <div className="relative z-10">
                        <button
                            disabled={promoCode.length < 8}
                            onClick={() => {
                                // Here we would validate code
                                setPromoCode('');
                                setCurrentSubView('plan-success');
                            }}
                            className="vision-btn px-20 py-8 rounded-full font-black text-xs uppercase tracking-[0.5em] bg-red-600 text-white shadow-[0_20px_80px_rgba(255,0,0,0.4)] hover:scale-110 disabled:opacity-20 disabled:scale-100 disabled:shadow-none"
                        >
                            RESGATAR AGORA
                        </button>
                    </div>
                    <p className="text-[10px] text-white/20 uppercase tracking-widest font-light italic">Válido para assinaturas Standard e Premium Vision.</p>
                </GlassPanel>

                <div className="w-full animate-in slide-in-from-bottom-10 duration-1000">
                    <VisionKeyboard onKeyClick={handleKeyClick} onBackspace={handleBackspace} />
                </div>
            </div>
        </div>
    );
};
