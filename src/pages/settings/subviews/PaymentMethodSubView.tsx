import React, { useState } from 'react';
import { GlassPanel } from '../../../../components/GlassPanel';
import { TiltCard } from '../components/TiltCard';
import { VisionKeyboard } from '../components/VisionKeyboard';

interface PaymentMethodSubViewProps {
    setCurrentSubView: (view: string | null) => void;
    cardNumber: string;
    setCardNumber: React.Dispatch<React.SetStateAction<string>>;
    cardHolder: string;
    setCardHolder: React.Dispatch<React.SetStateAction<string>>;
    cardExpiry: string;
    setCardExpiry: React.Dispatch<React.SetStateAction<string>>;
}

export const PaymentMethodSubView: React.FC<PaymentMethodSubViewProps> = ({
    setCurrentSubView,
    cardNumber,
    setCardNumber,
    cardHolder,
    setCardHolder,
    cardExpiry,
    setCardExpiry
}) => {
    const [isEditingCard, setIsEditingCard] = useState(false);
    const [focusedField, setFocusedField] = useState<'number' | 'holder' | 'expiry'>('number');

    const handleKeyClick = (key: string) => {
        if (focusedField === 'number') setCardNumber(p => p + key);
        else if (focusedField === 'holder') setCardHolder(p => p + key);
        else if (focusedField === 'expiry') setCardExpiry(p => p + key);
    };

    const handleBackspace = () => {
        if (focusedField === 'number') setCardNumber(p => p.slice(0, -1));
        else if (focusedField === 'holder') setCardHolder(p => p.slice(0, -1));
        else if (focusedField === 'expiry') setCardExpiry(p => p.slice(0, -1));
    };

    return (
        <div className="space-y-12 animate-in fade-in slide-in-from-right-5 duration-500">
            <div className="flex items-center gap-6 mb-8">
                <button onClick={() => setCurrentSubView(null)} className="w-12 h-12 vision-btn rounded-full flex items-center justify-center text-white/60 hover:text-white">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M15 19l-7-7 7-7" /></svg>
                </button>
                <div className="space-y-1">
                    <h2 className="text-4xl md:text-7xl font-black tracking-tighter">Método de Pagamento</h2>
                    <p className="text-[10px] font-black uppercase tracking-[0.5em] text-red-600/60">Cartões vinculados ao portal</p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
                <div className="lg:col-span-6 space-y-8">
                    <TiltCard intensity={20} className="w-full h-64" innerClassName="rounded-[2.5rem]! bg-linear-to-br! from-blue-900 to-indigo-950 p-10 flex flex-col justify-between shadow-3xl border border-white/20 overflow-hidden relative group">
                        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-20"></div>
                        <div className="flex justify-between items-start relative z-10">
                            <div className="w-14 h-10 rounded-lg bg-yellow-500/20 border border-yellow-500/30 flex items-center justify-center">
                                <div className="w-8 h-6 bg-linear-to-r from-yellow-600 to-yellow-400 rounded-sm"></div>
                            </div>
                            <span className="font-black italic text-2xl tracking-tighter">VISA</span>
                        </div>
                        <div className="space-y-6 relative z-10">
                            <p className="text-2xl md:text-3xl font-black tracking-[0.2em]">{cardNumber || '•••• •••• •••• ••••'}</p>
                            <div className="flex justify-between items-end">
                                <div>
                                    <p className="text-[8px] font-black uppercase tracking-widest text-white/40">TITULAR</p>
                                    <p className="font-bold text-sm tracking-widest">{cardHolder || 'NOME NO CARTÃO'}</p>
                                </div>
                                <div>
                                    <p className="text-[8px] font-black uppercase tracking-widest text-white/40">VALIDADE</p>
                                    <p className="font-bold text-sm">{cardExpiry || 'MM/AA'}</p>
                                </div>
                            </div>
                        </div>
                    </TiltCard>

                    <GlassPanel className="p-8! rounded-[2.5rem]! border border-white/5 space-y-4">
                        <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-white/20">Ações Rápidas</h4>
                        <button onClick={() => { setIsEditingCard(true); setFocusedField('number'); }} className="w-full vision-btn py-4 rounded-2xl font-black text-[10px] uppercase tracking-widest hover:text-red-500">Substituir Cartão Atual</button>
                        <button className="w-full vision-btn py-4 rounded-2xl font-black text-[10px] uppercase tracking-widest text-white/20">Remover Método</button>
                    </GlassPanel>
                </div>

                <div className="lg:col-span-6 space-y-8">
                    <GlassPanel className={`p-10! rounded-[3rem]! border ${isEditingCard ? 'border-red-600/40 shadow-2xl' : 'border-white/5 opacity-50'} transition-all`}>
                        <h3 className="text-xl font-black tracking-tight mb-8">Informações do Cartão</h3>
                        <div className="space-y-6">
                            <div className="space-y-2">
                                <p className="text-[9px] font-black uppercase text-white/30 ml-4">NÚMERO DO CARTÃO</p>
                                <div
                                    onClick={() => isEditingCard && setFocusedField('number')}
                                    className={`w-full vision-btn py-4 px-6 rounded-2xl border ${focusedField === 'number' && isEditingCard ? 'border-red-600/50 bg-white/10' : 'border-white/5'} font-bold tracking-widest h-14 flex items-center`}
                                >
                                    {cardNumber || 'Digite o número'}
                                </div>
                            </div>
                            <div className="space-y-2">
                                <p className="text-[9px] font-black uppercase text-white/30 ml-4">TITULAR</p>
                                <div
                                    onClick={() => isEditingCard && setFocusedField('holder')}
                                    className={`w-full vision-btn py-4 px-6 rounded-2xl border ${focusedField === 'holder' && isEditingCard ? 'border-red-600/50 bg-white/10' : 'border-white/5'} font-bold h-14 flex items-center`}
                                >
                                    {cardHolder || 'Nome impresso'}
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <p className="text-[9px] font-black uppercase text-white/30 ml-4">VALIDADE</p>
                                    <div
                                        onClick={() => isEditingCard && setFocusedField('expiry')}
                                        className={`w-full vision-btn py-4 px-6 rounded-2xl border ${focusedField === 'expiry' && isEditingCard ? 'border-red-600/50 bg-white/10' : 'border-white/5'} font-bold h-14 flex items-center`}
                                    >
                                        {cardExpiry || 'MM/AA'}
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <p className="text-[9px] font-black uppercase text-white/30 ml-4">CVV</p>
                                    <div className="w-full vision-btn py-4 px-6 rounded-2xl border border-white/5 font-bold h-14 flex items-center">•••</div>
                                </div>
                            </div>
                        </div>
                        <button
                            disabled={!isEditingCard}
                            onClick={() => {
                                setIsEditingCard(false);
                                setCurrentSubView(null);
                            }}
                            className="w-full vision-btn mt-10 py-5 rounded-3xl font-black text-[10px] uppercase tracking-widest bg-red-600 text-white shadow-3xl disabled:opacity-20"
                        >
                            SALVAR NOVO CARTÃO
                        </button>
                    </GlassPanel>
                </div>
            </div>

            <div className="animate-in slide-in-from-bottom-10 duration-1000">
                <VisionKeyboard onKeyClick={handleKeyClick} onBackspace={handleBackspace} />
            </div>
        </div>
    );
};
