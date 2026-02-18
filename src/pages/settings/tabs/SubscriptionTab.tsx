import React from 'react';
import { GlassPanel } from '../../../../components/GlassPanel';

interface SubscriptionTabProps {
    currentPlan: any;
    currentPlanId: string;
    setCurrentSubView: (view: string) => void;
    cardNumber: string;
    cardExpiry: string;
}

export const SubscriptionTab: React.FC<SubscriptionTabProps> = React.memo(({ currentPlan, currentPlanId, setCurrentSubView, cardNumber, cardExpiry }) => {
    return (
        <div className="space-y-10 animate-in fade-in slide-in-from-right-5 duration-500">
            <div className="space-y-2">
                <h2 className="text-4xl md:text-8xl font-black tracking-tighter">Assinatura</h2>
                <p className="text-[10px] font-black uppercase tracking-[0.5em] text-red-600">SEU PORTAL DE BENEFÍCIOS ILIMITADOS</p>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <div className="lg:col-span-7">
                    <GlassPanel className={`p-0! rounded-[3rem]! border ${currentPlanId === 'premium' ? 'border-red-600/20' : 'border-white/10'} bg-black/40 shadow-3xl overflow-hidden`}>
                        <div className="p-12 space-y-10">
                            <div className="flex justify-between items-start">
                                <div>
                                    <h3 className="text-4xl font-black tracking-tighter mb-4">Plano {currentPlan?.name}</h3>
                                    <p className="text-lg text-white/60 font-light leading-relaxed max-w-lg">Qualidade {currentPlan?.quality} e streaming em até {currentPlan?.screens}.</p>
                                </div>
                                <div className={`px-4 py-1.5 rounded-full text-[8px] font-black uppercase tracking-widest ${currentPlanId === 'premium' ? 'bg-red-600 text-white' : 'bg-white/10 text-white/60'}`}>Ativo</div>
                            </div>
                            <div className="space-y-4">
                                {currentPlan?.features?.map((feat: string, i: number) => (
                                    <div key={i} className="flex items-center gap-4 text-base font-bold text-white/90">
                                        <svg className={`w-5 h-5 ${currentPlanId === 'premium' ? 'text-red-600' : 'text-blue-500'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="4" d="M5 13l4 4L19 7" /></svg>
                                        {feat}
                                    </div>
                                ))}
                            </div>
                        </div>
                        <div className="px-12 py-8 bg-white/5 flex items-center justify-between border-t border-white/5">
                            <div>
                                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-white/30">PRÓXIMA FATURA</p>
                                <p className="text-2xl font-black">12 de Jan, 2025</p>
                            </div>
                            <button
                                onClick={() => setCurrentSubView('change-plan')}
                                className={`vision-btn px-10 py-4 rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] hover:text-white border ${currentPlanId === 'premium' ? 'text-red-500 border-red-600/10 hover:border-red-600/40' : 'text-blue-500 border-blue-600/10 hover:border-blue-600/40'}`}
                            >
                                ALTERAR PLANO
                            </button>
                        </div>
                    </GlassPanel>
                </div>
                <div className="lg:col-span-5 space-y-8">
                    <GlassPanel onClick={() => setCurrentSubView('payment-method')} className="p-8! rounded-[2.5rem]! border border-white/5 bg-white/5 shadow-xl cursor-pointer hover:bg-white/10 transition-all group">
                        <div className="flex justify-between items-center mb-8">
                            <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-white/30">MÉTODO DE PAGAMENTO</h4>
                            <svg className="w-4 h-4 text-white/10 group-hover:text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M9 5l7 7-7 7" /></svg>
                        </div>
                        <div className="flex items-center gap-6">
                            <div className="w-16 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center font-black italic text-sm tracking-tighter">VISA</div>
                            <div>
                                <p className="font-black text-xl tracking-widest">{cardNumber.slice(-9)}</p>
                                <p className="text-[10px] text-white/30 uppercase tracking-[0.2em]">EXPIRA {cardExpiry}</p>
                            </div>
                        </div>
                    </GlassPanel>
                    <GlassPanel onClick={() => setCurrentSubView('redeem-code')} className="p-8! rounded-[2.5rem]! border border-white/5 bg-white/5 shadow-xl cursor-pointer hover:bg-white/10 transition-all group">
                        <div className="flex justify-between items-center mb-8">
                            <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-white/30">RESGATAR CÓDIGO</h4>
                            <svg className="w-4 h-4 text-white/10 group-hover:text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M9 5l7 7-7 7" /></svg>
                        </div>
                        <button className="w-full py-5 rounded-2xl font-black text-[10px] uppercase tracking-widest bg-white/10 group-hover:bg-white/20 transition-all text-white border border-white/5 shadow-lg">ADICIONAR CARTÃO PRESENTE</button>
                    </GlassPanel>
                </div>
            </div>
        </div>
    );
});
