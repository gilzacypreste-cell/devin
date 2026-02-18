import React from 'react';
import { GlassPanel } from '../../../../components/GlassPanel';
import { Device } from '../../../../services/supabaseService';

interface DevicesTabProps {
    devices: Device[];
    currentPlan: any;
    handleAddDevice: () => void;
    handleRemoveDevice: (id: string) => void;
}

export const DevicesTab: React.FC<DevicesTabProps> = React.memo(({ devices, currentPlan, handleAddDevice, handleRemoveDevice }) => {
    return (
        <div className="space-y-10 animate-in fade-in slide-in-from-right-5 duration-500">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="space-y-4">
                    <h2 className="text-4xl md:text-8xl font-black tracking-tighter">Aparelhos</h2>
                    <p className="text-[10px] font-black uppercase tracking-[0.5em] text-white/40">
                        LIMITE ATUAL: {devices.length} DE {currentPlan?.device_limit} ({currentPlan?.name})
                    </p>
                </div>
                <button
                    onClick={handleAddDevice}
                    disabled={devices.length >= (currentPlan?.device_limit || 0)}
                    className={`vision-btn px-8 py-4 rounded-2xl font-black text-[10px] uppercase tracking-widest flex items-center gap-3 group shadow-2xl transition-all ${devices.length >= (currentPlan?.device_limit || 0) ? 'opacity-20 cursor-not-allowed' : 'text-red-500 hover:text-white border border-red-600/20'}`}
                >
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-white transition-all ${devices.length >= (currentPlan?.device_limit || 0) ? 'bg-zinc-700' : 'bg-red-600 group-hover:scale-110'}`}>
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="4" d="M12 4v16m8-8H4" /></svg>
                    </div>
                    Vincular Aparelho
                </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {devices.map((device) => (
                    <GlassPanel key={device.id} className={`p-10! rounded-[3rem]! border ${device.is_current_session ? 'border-red-600/30 shadow-[0_0_50px_rgba(255,0,0,0.1)]' : 'border-white/5'} flex flex-col gap-6 group hover:border-white/20 transition-all animate-in zoom-in-95 duration-500`}>
                        <div className="flex items-center justify-between">
                            <div className={`w-16 h-16 rounded-3xl flex items-center justify-center ${device.is_current_session ? 'bg-red-600 text-white shadow-xl' : 'bg-white/5 text-white/40 group-hover:text-white transition-colors'}`}>
                                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={device.icon} /></svg>
                            </div>
                            {device.is_current_session && <span className="text-[8px] font-black uppercase tracking-[0.4em] text-red-500 animate-pulse">SESSION_LIVE</span>}
                        </div>
                        <div>
                            <h5 className="text-2xl font-black tracking-tight">{device.name}</h5>
                            <p className="text-[10px] font-black uppercase tracking-widest text-white/20">{device.type}</p>
                            <p className={`mt-6 text-sm ${device.is_current_session ? 'text-red-500 font-bold' : 'text-white/40 font-light'}`}>
                                {device.is_current_session ? 'Ativo agora' : new Date(device.last_active).toLocaleDateString()}
                            </p>
                        </div>
                        {!device.is_current_session && (
                            <button
                                onClick={() => handleRemoveDevice(device.id)}
                                className="vision-btn py-3 rounded-xl font-black text-[9px] uppercase tracking-widest text-white/20 hover:text-red-600"
                            >
                                Encerrar Sessão
                            </button>
                        )}
                    </GlassPanel>
                ))}
            </div>
        </div>
    );
});
