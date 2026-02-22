import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Lock, User, Baby, Loader2 } from 'lucide-react';
import { UserProfile } from '../types';
import { useSpatialNav } from '../hooks/useSpatialNavigation';
import { useAuth } from '../contexts/AuthContext';
import { getProfiles } from '../services/profileService';
import { playSelectSound, playNavigateSound } from '../utils/soundEffects';

interface WhoIsWatchingProps {
  onSelect: (profile: UserProfile) => void;
  onAddProfile?: () => void;
  onManageProfiles?: () => void;
}

/** Perfis placeholder quando não há dados do backend */
const PLACEHOLDER_PROFILES: UserProfile[] = [
  { id: 'pito', name: 'Pito', isKids: false, avatarColor: 'bg-gray-600' },
  { id: 'kids', name: 'Kids', isKids: true, avatarColor: 'bg-amber-500', parentalPin: '1234' },
];

const WhoIsWatching: React.FC<WhoIsWatchingProps> = ({
  onSelect,
  onAddProfile,
  onManageProfiles,
}) => {
  const { user } = useAuth();
  const [profiles, setProfiles] = useState<UserProfile[]>(PLACEHOLDER_PROFILES);
  const [loading, setLoading] = useState(true);
  const { setPosition } = useSpatialNav();

  const loadProfiles = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    try {
      setLoading(true);
      const data = await Promise.race([
        getProfiles(user.id),
        new Promise<UserProfile[]>((_, reject) => setTimeout(() => reject(new Error('Timeout')), 10000)),
      ]);
      setProfiles((data?.length ? data : PLACEHOLDER_PROFILES) as UserProfile[]);
    } catch {
      setProfiles(PLACEHOLDER_PROFILES);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { loadProfiles(); }, [loadProfiles]);

  const handleProfileClick = (profile: UserProfile) => {
    playSelectSound();
    onSelect(profile);
  };

  const handleAddClick = () => {
    playSelectSound();
    onAddProfile?.();
  };

  const handleManageClick = () => {
    playSelectSound();
    onManageProfiles?.();
  };

  return (
    <div
      className="fixed inset-0 flex items-center justify-center overflow-hidden font-sans"
      data-nav-row="0"
    >

      {/* Main glass card — responsivo TVBox (tela grande: escala maior) */}
      <div className="relative z-10 w-full max-w-[540px] px-5 tv:max-w-[640px]" style={{ transform: 'scale(0.85)' }}>
        <div
          className="rounded-[28px] p-8 md:p-10 flex flex-col gap-6"
          style={{
            background: 'linear-gradient(135deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.06) 100%)',
            border: '1px solid rgba(255,255,255,0.1)',
            boxShadow: '0 24px 80px rgba(0,0,0,0.6), 0 2px 0 rgba(255,255,255,0.06) inset, 0 -1px 0 rgba(0,0,0,0.3) inset',
          }}
        >
          {/* Logo — igual Login */}
          <div className="flex flex-col items-center gap-3 pt-2">
            <img
              src="/logored.png"
              alt="REDX"
              className="h-12 w-auto object-contain drop-shadow-[0_2px_20px_rgba(229,9,20,0.3)]"
            />
            <p className="text-[11px] font-medium tracking-[0.3em] uppercase text-white/30">
              QUEM ESTÁ ASSISTINDO?
            </p>
          </div>

          {/* Grid horizontal de perfis — maior em TV */}
          <div className="flex flex-row items-center justify-center gap-6 w-full min-h-[200px]">
            {loading ? (
              <div className="flex items-center gap-3 py-8 w-full justify-center">
                <Loader2 size={24} className="animate-spin text-white/60" />
                <span className="text-white/40 text-sm font-medium">Carregando...</span>
              </div>
            ) : (
              <>
            {profiles.slice(0, 2).map((profile, idx) => (
              <button
                key={profile.id}
                type="button"
                onClick={() => handleProfileClick(profile)}
                onFocus={() => {
                  playNavigateSound();
                  setPosition(0, idx);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleProfileClick(profile);
                  }
                  if (e.key === 'ArrowLeft' && idx > 0) {
                    e.preventDefault();
                    setPosition(0, idx - 1);
                    (document.querySelector(`[data-nav-col="${idx - 1}"]`) as HTMLElement)?.focus();
                  }
                  if (e.key === 'ArrowRight') {
                    e.preventDefault();
                    setPosition(0, idx + 1);
                    (document.querySelector(`[data-nav-col="${idx + 1}"]`) as HTMLElement)?.focus();
                  }
                }}
                tabIndex={0}
                data-nav-item
                data-nav-col={idx}
                className="flex flex-col items-center min-w-[120px] text-center cursor-pointer outline-none focus:outline-none rounded-2xl transition-all duration-200 ease-out focus:scale-110 focus:ring-2 focus:ring-[#E50914]/60 focus:ring-offset-2 focus:ring-offset-transparent focus:shadow-[0_0_30px_rgba(229,9,20,0.25)] focus:bg-white/[0.08]"
                style={{
                  padding: '16px 12px',
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid rgba(255,255,255,0.06)',
                }}
              >
                <div className="w-20 h-20 rounded-2xl overflow-hidden mb-3 relative flex items-center justify-center shrink-0">
                  {profile.avatar ? (
                    <img src={profile.avatar} alt={profile.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className={`w-full h-full ${profile.avatarColor || 'bg-gray-600'} flex items-center justify-center`}>
                      {profile.isKids ? (
                        <Baby size={28} className="text-white/90" />
                      ) : (
                        <User size={28} className="text-white/90" />
                      )}
                    </div>
                  )}
                  {profile.parentalPin && (
                    <div className="absolute top-1 right-1 p-0.5 rounded-full bg-black/50">
                      <Lock size={10} className="text-white/70" />
                    </div>
                  )}
                </div>
                <span className="text-sm font-semibold text-white truncate w-full">{profile.name}</span>
                <span className="text-[10px] font-bold tracking-wider uppercase text-white/40">
                  {profile.isKids ? 'KIDS' : idx === 0 ? 'PRINCIPAL' : 'MEMBRO'}
                </span>
              </button>
            ))}

            {/* Adicionar Perfil */}
            <button
              type="button"
              onClick={handleAddClick}
              onFocus={() => {
                playNavigateSound();
                setPosition(0, profiles.length);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleAddClick();
                }
                if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  setPosition(0, profiles.length - 1);
                  (document.querySelector(`[data-nav-col="${profiles.length - 1}"]`) as HTMLElement)?.focus();
                }
              }}
              tabIndex={0}
              data-nav-item
              data-nav-col={profiles.length}
              className="flex flex-col items-center min-w-[120px] text-center cursor-pointer outline-none focus:outline-none rounded-2xl transition-all duration-200 ease-out focus:scale-110 focus:ring-2 focus:ring-[#E50914]/60 focus:ring-offset-2 focus:ring-offset-transparent focus:shadow-[0_0_30px_rgba(229,9,20,0.25)] focus:bg-white/[0.08]"
              style={{
                padding: '16px 12px',
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(255,255,255,0.06)',
              }}
            >
              <div
                className="w-20 h-20 rounded-2xl flex items-center justify-center mb-3 shrink-0"
                style={{
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid rgba(255,255,255,0.06)',
                }}
              >
                <Plus size={28} className="text-white/40" />
              </div>
              <span className="text-sm font-medium text-white/40 truncate w-full">Adicionar</span>
              <span className="text-[10px] font-bold tracking-wider uppercase text-white/25">NOVO PERFIL</span>
            </button>
              </>
            )}
          </div>

          {/* Botão Gerenciar Perfis — mesmo estilo do botão Entrar do Login */}
          <button
            type="button"
            onClick={handleManageClick}
            onFocus={() => playNavigateSound()}
            onKeyDown={(e) => {
              if (e.key === 'ArrowUp') {
                e.preventDefault();
                setPosition(0, profiles.length);
              }
              if (e.key === 'Enter') {
                e.preventDefault();
                handleManageClick();
              }
            }}
            tabIndex={0}
            data-nav-item
            data-nav-col={profiles.length + 1}
            className="relative w-full py-3.5 rounded-2xl font-bold text-[13px] tracking-wide flex items-center justify-center gap-2.5 transition-all duration-200 overflow-hidden group focus:outline-none focus:ring-2 focus:ring-white/35 focus:ring-offset-2 focus:ring-offset-transparent focus:scale-[1.02]"
            style={{
              background: 'linear-gradient(135deg, rgba(229,9,20,0.9) 0%, rgba(178,7,16,0.9) 100%)',
              boxShadow: '0 8px 32px rgba(229,9,20,0.25), 0 2px 0 rgba(255,255,255,0.1) inset',
              border: '1px solid rgba(255,255,255,0.1)',
              color: '#ffffff',
            }}
          >
            <span
              className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
              style={{
                background: 'linear-gradient(135deg, rgba(255,255,255,0.15) 0%, transparent 50%)',
              }}
            />
            <span className="relative z-10">GERENCIAR PERFIS</span>
          </button>
        </div>

        {/* Subtle bottom reflection — igual Login */}
        <div
          className="mx-auto mt-[-1px] w-[80%] h-[60px] rounded-b-[28px] opacity-30 pointer-events-none"
          style={{
            background: 'linear-gradient(180deg, rgba(255,255,255,0.03) 0%, transparent 100%)',
            filter: 'blur(20px)',
          }}
        />
      </div>
    </div>
  );
};

export default WhoIsWatching;
