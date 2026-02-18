import React from 'react';
import { GlassPanel } from '../../../../components/GlassPanel';
import { UserSettings, Plan, Device } from '../../../../services/supabaseService';

interface OverviewTabProps {
    userSettings: UserSettings | null;
    currentPlanId: string;
    currentPlan: any;
    devices: Device[];
    cardNumber: string;
}

export const OverviewTab: React.FC<OverviewTabProps> = React.memo(({ userSettings, currentPlanId, currentPlan, devices, cardNumber }) => {
    return (
        <div className="space-y-10 animate-in fade-in slide-in-from-right-5 duration-500">
            <div className="space-y-4">
                <h2 className="text-4xl md:text-8xl font-black tracking-tighter">Visão geral</h2>
                <p className="text-[10px] font-black uppercase tracking-[0.5em] text-red-600/60">Sua central de controle RED X</p>
            </div>
            <GlassPanel className="p-10! rounded-[3rem]! border border-white/10 space-y-12 shadow-3xl">
                <div className="flex flex-col md:flex-row items-center gap-10 border-b border-white/5 pb-12">
                    <div className="w-32 h-32 rounded-[2.5rem] bg-blue-600 flex items-center justify-center text-5xl font-black shadow-3xl text-white">
                        {userSettings?.name ? userSettings.name[0] : 'F'}
                    </div>
                    <div className="flex-1 text-center md:text-left space-y-3">
                        <h3 className="text-4xl font-black tracking-tight">{userSettings?.name || 'Carregando...'}</h3>
                        <p className="text-white/40 font-light text-lg">{userSettings?.email || '...'}</p>
                        <div className="flex flex-wrap justify-center md:justify-start gap-4 pt-2">
                            <span className={`text-[9px] font-black uppercase tracking-[0.2em] px-4 py-1.5 rounded-full border ${currentPlanId === 'premium' ? 'text-red-500 bg-red-600/10 border-red-600/20' : 'text-blue-500 bg-blue-600/10 border-blue-600/20'}`}>
                                Membro {currentPlan?.name}
                            </span>
                            <span className="text-[9px] font-black uppercase tracking-[0.2em] text-white/30 bg-white/5 px-4 py-1.5 rounded-full border border-white/5">Ativo há 2 anos</span>
                        </div>
                    </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-center md:text-left">
                    <div className="space-y-4">
                        <p className="text-[10px] font-black uppercase tracking-[0.4em] text-white/20">Planos & Pagamentos</p>
                        <div className="space-y-2">
                            <p className="font-bold text-lg">{currentPlan?.name}</p>
                            <p className="text-xs text-white/40">Próxima fatura: 12 de Jan, 2025</p>
                            <p className="text-xs text-white/40">Cartão •••• {cardNumber.slice(-4)}</p>
                        </div>
                    </div>
                    <div className="space-y-4">
                        <p className="text-[10px] font-black uppercase tracking-[0.4em] text-white/20">Aparelhos Ligados</p>
                        <div className="space-y-2">
                            <p className="font-bold text-lg">{devices.length} de {currentPlan?.device_limit || 3} Dispositivos</p>
                            <p className="text-xs text-white/40">Vision Pro (Ativo)</p>
                            <p className="text-xs text-white/40">{devices.length > 1 ? `e outros ${devices.length - 1}` : 'Nenhum outro'}</p>
                        </div>
                    </div>
                    <div className="space-y-4">
                        <p className="text-[10px] font-black uppercase tracking-[0.4em] text-white/20">Preferências</p>
                        <div className="space-y-2">
                            <p className="font-bold text-lg">Português (Brasil)</p>
                            <p className="text-xs text-white/40">Legendas: Ativadas</p>
                            <p className="text-xs text-white/40">Qualidade: {currentPlan?.quality}</p>
                        </div>
                    </div>
                </div>
            </GlassPanel>
        </div>
    );
});
