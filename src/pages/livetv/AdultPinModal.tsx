import React, { memo, useState, useRef, useEffect, useCallback } from 'react';
import { Lock, X } from 'lucide-react';
import { playSelectSound, playNavigateSound } from '@/utils/soundEffects';

interface AdultPinModalProps {
    onSuccess: () => void;
    onCancel: () => void;
}

/** PIN configurável via env VITE_ADULT_PIN */
function getAdultPin(): string {
    const envPin = import.meta.env.VITE_ADULT_PIN;
    if (envPin && typeof envPin === 'string' && envPin.length === 4) return envPin;
    return String(0).padStart(4, '0');
}
const CORRECT_PIN = getAdultPin();
const PIN_LENGTH = 4;
const STORAGE_KEY = 'redx-adult-unlocked';

/** Verifica se adulto já foi desbloqueado nesta sessão */
export function isAdultUnlocked(): boolean {
    try {
        return sessionStorage.getItem(STORAGE_KEY) === '1';
    } catch {
        return false;
    }
}

/** Marca adulto como desbloqueado para a sessão */
export function setAdultUnlocked(): void {
    try {
        sessionStorage.setItem(STORAGE_KEY, '1');
    } catch {}
}

/** Verifica se um canal é adulto pela categoria */
export function isAdultChannel(category: string): boolean {
    if (!category) return false;
    const cat = category.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return cat.includes('adulto') || cat.includes('adult') || cat.includes('+18') || cat.includes('xxx');
}

const AdultPinModal: React.FC<AdultPinModalProps> = ({ onSuccess, onCancel }) => {
    const [pin, setPin] = useState('');
    const [error, setError] = useState(false);
    const [shake, setShake] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        const t = setTimeout(() => inputRef.current?.focus(), 100);
        return () => clearTimeout(t);
    }, []);

    const handleDigit = useCallback((digit: string) => {
        setError(false);
        setPin(prev => {
            const next = (prev + digit).slice(0, PIN_LENGTH);
            if (next.length === PIN_LENGTH) {
                if (next === CORRECT_PIN) {
                    playSelectSound();
                    setAdultUnlocked();
                    setTimeout(() => onSuccess(), 150);
                } else {
                    setError(true);
                    setShake(true);
                    setTimeout(() => { setShake(false); setPin(''); }, 600);
                }
            } else {
                playNavigateSound();
            }
            return next;
        });
    }, [onSuccess]);

    const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
        if (e.key === 'Escape' || e.key === 'Backspace') {
            if (pin.length > 0 && e.key === 'Backspace') {
                e.preventDefault();
                setPin(prev => prev.slice(0, -1));
                setError(false);
            } else {
                e.preventDefault();
                onCancel();
            }
            return;
        }
        if (/^[0-9]$/.test(e.key)) {
            e.preventDefault();
            handleDigit(e.key);
        }
    }, [pin, handleDigit, onCancel]);

    return (
        <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 backdrop-blur-xl"
            onKeyDown={handleKeyDown}
            tabIndex={-1}
            ref={el => el?.focus()}
        >
            <div
                className={`w-[340px] rounded-3xl p-8 flex flex-col items-center gap-6 transition-transform ${shake ? 'animate-shake' : ''}`}
                style={{
                    background: 'linear-gradient(135deg, rgba(255,255,255,0.1) 0%, rgba(255,255,255,0.04) 100%)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    boxShadow: '0 24px 80px rgba(0,0,0,0.6)',
                }}
            >
                {/* Header */}
                <div className="flex items-center justify-between w-full">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-[#E50914]/20 flex items-center justify-center">
                            <Lock size={18} className="text-[#E50914]" />
                        </div>
                        <div>
                            <h3 className="text-sm font-bold text-white">Conteúdo Adulto</h3>
                            <p className="text-[10px] text-white/40">Digite o PIN para acessar</p>
                        </div>
                    </div>
                    <button
                        onClick={onCancel}
                        className="w-8 h-8 rounded-full flex items-center justify-center bg-white/5 hover:bg-white/10 transition-colors"
                        tabIndex={0}
                    >
                        <X size={14} className="text-white/50" />
                    </button>
                </div>

                {/* PIN dots */}
                <div className="flex items-center gap-4 py-4">
                    {Array.from({ length: PIN_LENGTH }).map((_, i) => (
                        <div
                            key={i}
                            className={`w-12 h-12 rounded-2xl flex items-center justify-center text-xl font-black transition-all duration-200 ${
                                i < pin.length
                                    ? error
                                        ? 'bg-red-500/20 border-red-500/50 text-red-400'
                                        : 'bg-white/15 border-white/30 text-white'
                                    : 'bg-white/5 border-white/10 text-white/20'
                            }`}
                            style={{ border: '1px solid' }}
                        >
                            {i < pin.length ? '●' : '—'}
                        </div>
                    ))}
                </div>

                {/* Error message */}
                {error && (
                    <p className="text-xs text-red-400 font-medium animate-in fade-in">PIN incorreto. Tente novamente.</p>
                )}

                {/* Hidden input for keyboard capture */}
                <input
                    ref={inputRef}
                    type="tel"
                    maxLength={PIN_LENGTH}
                    className="sr-only"
                    value={pin}
                    onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, '').slice(0, PIN_LENGTH);
                        setPin(val);
                        if (val.length === PIN_LENGTH) {
                            if (val === CORRECT_PIN) {
                                playSelectSound();
                                setAdultUnlocked();
                                setTimeout(() => onSuccess(), 150);
                            } else {
                                setError(true);
                                setShake(true);
                                setTimeout(() => { setShake(false); setPin(''); }, 600);
                            }
                        }
                    }}
                    onKeyDown={handleKeyDown}
                    autoComplete="off"
                />

                {/* Numpad for TV remote (visual) */}
                <div className="grid grid-cols-3 gap-2 w-full max-w-[240px]">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, null, 0, 'del'].map((key, i) => {
                        if (key === null) return <div key={i} />;
                        return (
                            <button
                                key={i}
                                tabIndex={0}
                                onClick={() => {
                                    if (key === 'del') {
                                        setPin(prev => prev.slice(0, -1));
                                        setError(false);
                                    } else {
                                        handleDigit(String(key));
                                    }
                                }}
                                className="h-12 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-bold text-sm transition-all active:scale-95 focus:outline-none focus:ring-2 focus:ring-white/30"
                            >
                                {key === 'del' ? '⌫' : key}
                            </button>
                        );
                    })}
                </div>

                <p className="text-[9px] text-white/25 text-center">Use o controle remoto ou teclado</p>
            </div>

            {/* Shake animation */}
            <style>{`
                @keyframes shake {
                    0%, 100% { transform: translateX(0); }
                    10%, 30%, 50%, 70%, 90% { transform: translateX(-6px); }
                    20%, 40%, 60%, 80% { transform: translateX(6px); }
                }
                .animate-shake { animation: shake 0.5s ease-in-out; }
            `}</style>
        </div>
    );
};

export default memo(AdultPinModal);
