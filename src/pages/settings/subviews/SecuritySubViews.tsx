import React from 'react';
import { GlassPanel } from '../../../../components/GlassPanel';
import { VisionKeyboard } from '../components/VisionKeyboard';
import { UserSettings } from '../../../../services/supabaseService';

/* -------------------------------------------------------------------------- */
/*                            ChangePasswordSubView                           */
/* -------------------------------------------------------------------------- */
export const ChangePasswordSubView: React.FC<{ setCurrentSubView: (v: string | null) => void }> = ({ setCurrentSubView }) => {
    return (
        <div className="space-y-10 animate-in fade-in slide-in-from-right-5 duration-500">
            <div className="flex items-center gap-6 mb-8">
                <button onClick={() => setCurrentSubView(null)} className="w-12 h-12 vision-btn rounded-full flex items-center justify-center text-white/60 hover:text-white">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M15 19l-7-7 7-7" /></svg>
                </button>
                <h2 className="text-4xl md:text-7xl font-black tracking-tighter">Alterar Senha</h2>
            </div>
            <GlassPanel className="p-12! rounded-[3rem]! border border-white/10 max-w-2xl space-y-8">
                <div className="space-y-6">
                    <div className="space-y-2">
                        <p className="text-[10px] font-black uppercase tracking-[0.4em] text-white/30 ml-4">SENHA ATUAL</p>
                        <div className="w-full vision-btn py-5 px-8 rounded-2xl border border-white/5 text-xl font-light tracking-[0.5em] flex items-center">••••••••</div>
                    </div>
                    <div className="space-y-2">
                        <p className="text-[10px] font-black uppercase tracking-[0.4em] text-white/30 ml-4">NOVA SENHA</p>
                        <div className="w-full vision-btn py-5 px-8 rounded-2xl border border-red-600/20 text-xl font-light tracking-[0.5em] bg-red-600/5 h-16 flex items-center"></div>
                    </div>
                    <div className="space-y-2">
                        <p className="text-[10px] font-black uppercase tracking-[0.4em] text-white/30 ml-4">CONFIRMAR NOVA SENHA</p>
                        <div className="w-full vision-btn py-5 px-8 rounded-2xl border border-white/5 text-xl font-light tracking-[0.5em] h-16 flex items-center"></div>
                    </div>
                </div>
                <button onClick={() => setCurrentSubView(null)} className="w-full vision-btn vision-btn-highlight py-6 rounded-3xl font-black text-xs uppercase tracking-widest text-red-500 hover:text-white border border-red-600/20 shadow-2xl">SALVAR ALTERAÇÕES</button>
                <p className="text-center text-[10px] font-light text-white/20 italic">"Sua segurança é nossa prioridade no portal RED X."</p>
            </GlassPanel>
            <VisionKeyboard onKeyClick={() => { }} onBackspace={() => { }} />
        </div>
    );
};

/* -------------------------------------------------------------------------- */
/*                              TwoFactorSubView                              */
/* -------------------------------------------------------------------------- */
export const TwoFactorSubView: React.FC<{ setCurrentSubView: (v: string | null) => void, userSettings: UserSettings | null }> = ({ setCurrentSubView, userSettings }) => {
    return (
        <div className="space-y-10 animate-in fade-in slide-in-from-right-5 duration-500">
            <div className="flex items-center gap-6 mb-8">
                <button onClick={() => setCurrentSubView(null)} className="w-12 h-12 vision-btn rounded-full flex items-center justify-center text-white/60 hover:text-white">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M15 19l-7-7 7-7" /></svg>
                </button>
                <h2 className="text-4xl md:text-7xl font-black tracking-tighter">Autenticação em Duas Etapas</h2>
            </div>
            <GlassPanel className="p-12! rounded-[3rem]! border border-red-600/30 bg-red-600/5 space-y-10">
                <div className="flex items-center gap-8">
                    <div className="w-20 h-20 rounded-3xl bg-red-600 flex items-center justify-center text-white shadow-3xl">
                        <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" /></svg>
                    </div>
                    <div>
                        <h3 className="text-3xl font-black tracking-tight">STATUS: {userSettings?.two_factor_enabled ? 'ATIVO' : 'INATIVO'}</h3>
                        <p className="text-white/60 font-light">Sua conta está protegida por verificação via dispositivo móvel.</p>
                    </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-10 border-t border-white/5">
                    <div className="space-y-4">
                        <p className="text-[10px] font-black uppercase tracking-[0.4em] text-white/30">NÚMERO DE TELEFONE</p>
                        <div className="vision-btn p-6 rounded-2xl flex justify-between items-center bg-white/5 border border-white/5 h-16">
                            <span className="font-bold">{userSettings?.phone || '+55 •• ••••• ••••'}</span>
                            <span className="text-[8px] font-black text-red-500 uppercase tracking-widest">VERIFICADO</span>
                        </div>
                    </div>
                    <div className="space-y-4">
                        <p className="text-[10px] font-black uppercase tracking-[0.4em] text-white/30">E-MAIL DE RECUPERAÇÃO</p>
                        <div className="vision-btn p-6 rounded-2xl flex justify-between items-center bg-white/5 border border-white/5 h-16">
                            <span className="font-bold">{userSettings?.email}</span>
                            <span className="text-[8px] font-black text-red-500 uppercase tracking-widest">VERIFICADO</span>
                        </div>
                    </div>
                </div>
                <button onClick={() => setCurrentSubView(null)} className="vision-btn px-10 py-5 rounded-2xl font-black text-[10px] uppercase tracking-[0.3em] border border-white/10">Desativar Autenticação</button>
            </GlassPanel>
        </div>
    );
};

/* -------------------------------------------------------------------------- */
/*                              PasskeysSubView                               */
/* -------------------------------------------------------------------------- */
export const PasskeysSubView: React.FC<{ setCurrentSubView: (v: string | null) => void }> = ({ setCurrentSubView }) => {
    return (
        <div className="space-y-10 animate-in fade-in slide-in-from-right-5 duration-500">
            <div className="flex items-center gap-6 mb-8">
                <button onClick={() => setCurrentSubView(null)} className="w-12 h-12 vision-btn rounded-full flex items-center justify-center text-white/60 hover:text-white">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7" /></svg>
                </button>
                <h2 className="text-4xl md:text-7xl font-black tracking-tighter">Chaves de Acesso</h2>
            </div>
            <div className="space-y-6">
                {[
                    { name: 'Apple Vision Pro (Este aparelho)', date: 'Adicionado hoje', icon: 'M12 11c0 3.517-1.009 6.799-2.753 9.571' },
                    { name: 'FaceID iPhone 15 Pro', date: 'Adicionado em 12/10/2024', icon: 'M12 11c0 3.517-1.009 6.799-2.753 9.571' }
                ].map((key, i) => (
                    <GlassPanel key={i} className="p-8! rounded-[2.5rem]! border border-white/5 flex justify-between items-center group hover:border-white/20">
                        <div className="flex items-center gap-6">
                            <div className="w-14 h-14 rounded-2xl bg-white/5 flex items-center justify-center text-white/40 group-hover:bg-red-600 group-hover:text-white transition-all shadow-xl">
                                <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 11c0 3.517-1.009 6.799-2.753 9.571m-3.44-2.04l.054-.09A10.003 10.003 0 0012 3c1.268 0 2.39.606 3.107 1.554m-2.107 10.102V14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v5a2 2 0 002 2h2.292" /></svg>
                            </div>
                            <div>
                                <h4 className="text-xl font-black">{key.name}</h4>
                                <p className="text-xs text-white/30 font-light">{key.date}</p>
                            </div>
                        </div>
                        <button className="vision-btn w-10 h-10 rounded-full flex items-center justify-center text-white/20 hover:text-red-500 hover:bg-red-600/10">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                        </button>
                    </GlassPanel>
                ))}
                <button onClick={() => setCurrentSubView(null)} className="w-full py-8 rounded-4xl vision-btn border-dashed border-2 border-white/10 font-black text-xs uppercase tracking-[0.5em] text-white/20 hover:text-white hover:bg-white/5 transition-all">
                    Adicionar nova Chave de Acesso
                </button>
            </div>
        </div>
    );
};

/* -------------------------------------------------------------------------- */
/*                              SignOutAllSubView                             */
/* -------------------------------------------------------------------------- */
export const SignOutAllSubView: React.FC<{ setCurrentSubView: (v: string | null) => void, userSettings: UserSettings | null }> = ({ setCurrentSubView, userSettings }) => {
    return (
        <div className="space-y-10 animate-in fade-in slide-in-from-right-5 duration-500">
            <div className="flex items-center gap-6 mb-8">
                <button onClick={() => setCurrentSubView(null)} className="w-12 h-12 vision-btn rounded-full flex items-center justify-center text-white/60 hover:text-white">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M15 19l-7-7 7-7" /></svg>
                </button>
                <h2 className="text-4xl md:text-7xl font-black tracking-tighter">Sair de Tudo</h2>
            </div>
            <GlassPanel className="p-16! rounded-[4rem]! border border-red-600/30 bg-red-600/5 text-center space-y-12">
                <div className="w-32 h-32 rounded-full bg-red-600/20 flex items-center justify-center text-red-500 mx-auto shadow-[0_0_80px_rgba(255,0,0,0.3)] border border-red-600/30">
                    <svg className="w-16 h-16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
                </div>
                <div className="max-w-xl mx-auto space-y-4">
                    <h3 className="text-4xl font-black tracking-tighter">Tem certeza absoluta?</h3>
                    <p className="text-xl text-white/60 font-light leading-relaxed">Isso encerrará sua sessão em todos os computadores, Smart TVs e computadores espaciais conectados à conta <span className="text-white font-bold">{userSettings?.email || 'fabricio@red-x.com'}</span>.</p>
                </div>
                <div className="flex flex-col md:flex-row gap-6 justify-center pt-8">
                    <button onClick={() => setCurrentSubView(null)} className="vision-btn px-16 py-6 rounded-3xl font-black text-xs uppercase tracking-widest bg-white/5 hover:bg-white/15">CANCELAR</button>
                    <button className="vision-btn px-16 py-6 rounded-3xl font-black text-xs uppercase tracking-widest bg-red-600 text-white shadow-[0_20px_60px_rgba(255,0,0,0.4)] hover:scale-110">SAIR DE TUDO AGORA</button>
                </div>
                <p className="text-[10px] font-black uppercase tracking-[0.4em] text-white/10 pt-4">AVISO: VOCÊ PRECISARÁ REAUTENTICAR TODOS OS SEUS DISPOSITIVOS VISION.</p>
            </GlassPanel>
        </div>
    );
};
