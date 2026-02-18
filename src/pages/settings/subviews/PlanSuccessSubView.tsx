import React from 'react';

// PlanSuccessSubView for "Portal Atualizado!"
export const PlanSuccessSubView: React.FC<{ currentPlan: any, setCurrentSubView: (view: string | null) => void, setActiveTab: (tab: string) => void }> = ({ currentPlan, setCurrentSubView, setActiveTab }) => {
    return (
        <div className="flex flex-col items-center justify-center py-20 text-center space-y-12 animate-in zoom-in-95 duration-700">
            <div className="relative">
                <div className="absolute inset-0 bg-red-600/30 blur-[100px] rounded-full animate-pulse"></div>
                <div className="w-32 h-32 rounded-full bg-red-600 flex items-center justify-center text-white shadow-[0_0_60px_rgba(255,0,0,0.4)] border-4 border-white/20 relative z-10 animate-bounce">
                    <svg className="w-16 h-16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="4" d="M5 13l4 4L19 7" /></svg>
                </div>
            </div>
            <div className="space-y-4">
                <h2 className="text-4xl md:text-8xl font-black tracking-tighter">Portal Atualizado!</h2>
                <p className="text-xl text-white/60 font-light max-w-lg mx-auto">Sua experiência RED X foi processada com sucesso. Aproveite o multiverso imersivo.</p>
            </div>
            <div className="thick-glass p-8! rounded-[2.5rem]! border border-white/10 w-full max-w-md">
                <p className="text-[10px] font-black uppercase tracking-[0.4em] text-white/20 mb-4">DETALHES DA TRANSAÇÃO</p>
                <div className="flex justify-between items-center py-3 border-b border-white/5">
                    <span className="text-white/40 font-light">Assinatura</span>
                    <span className="font-bold">{currentPlan?.name}</span>
                </div>
                <div className="flex justify-between items-center py-3">
                    <span className="text-white/40 font-light">Status</span>
                    <span className="text-green-500 font-black uppercase text-[10px]">ATIVO AGORA</span>
                </div>
            </div>
            <button
                onClick={() => {
                    setCurrentSubView(null);
                    setActiveTab('subscription');
                }}
                className="vision-btn px-16 py-6 rounded-3xl font-black text-xs uppercase tracking-widest bg-red-600 text-white shadow-3xl hover:scale-110"
            >
                VOLTAR AO PAINEL
            </button>
        </div>
    );
};
