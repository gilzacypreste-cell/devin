import React, { useState, useEffect, useCallback } from 'react';
import { UserProfile } from '../types';
import { useAuth } from '@/contexts/AuthContext';
import { useSpatialNav } from '@/hooks/useSpatialNavigation';
import { createProfile, getProfiles, updateProfile, deleteProfile, AVATAR_COLORS, PARENTAL_RATINGS, verifyParentalPin } from '@/services/profileService';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Pencil, Lock, Baby, Trash2, Check, X, Loader2 } from 'lucide-react';
import { playSelectSound, playNavigateSound, playBackSound } from '@/utils/soundEffects';

interface ProfilesProps {
  onSelect: (profile: UserProfile) => void;
}

const Profiles: React.FC<ProfilesProps> = ({ onSelect }) => {
  const { user } = useAuth();
  const { setPosition } = useSpatialNav();

  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState<UserProfile | null>(null);
  const [showPinModal, setShowPinModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [pinCurrent, setPinCurrent] = useState('');
  const [pinError, setPinError] = useState('');
  const [formData, setFormData] = useState<Partial<UserProfile>>({
    name: '',
    isKids: false,
    avatarColor: AVATAR_COLORS?.[0] ?? 'bg-blue-600',
    parentalRating: 'L',
    parentalPin: '',
    autoPlayNext: true,
  });

  const loadProfiles = useCallback(async () => {
    if (!user?.id) { setLoading(false); setLoadError(null); return; }
    try {
      setLoading(true);
      setLoadError(null);
      const data = await Promise.race([
        getProfiles(user.id),
        new Promise<UserProfile[]>((_, reject) => setTimeout(() => reject(new Error('Timeout')), 10000)),
      ]);
      setProfiles(data || []);
    } catch (err) {
      setProfiles([]);
      setLoadError(err instanceof Error ? err.message : 'Erro ao carregar perfis');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { loadProfiles(); }, [loadProfiles]);

  useEffect(() => {
    if (!loading && profiles.length > 0) {
      const t = setTimeout(() => {
        try {
          setPosition(0, 0);
          const firstBtn = document.querySelector('[data-nav-item]') as HTMLElement;
          if (firstBtn) firstBtn.focus();
        } catch {
          // SpatialNav pode não estar disponível em alguns contextos
        }
      }, 100);
      return () => clearTimeout(t);
    }
  }, [loading, profiles, setPosition]);

  const handleProfileClick = (profile: UserProfile) => {
    if (!profile) return;
    playSelectSound();
    if (isEditMode) {
      setSelectedProfile(profile);
      setSaveError(null);
      setFormData({
        name: profile.name,
        isKids: profile.isKids,
        avatarColor: profile.avatarColor || (AVATAR_COLORS?.[0] ?? 'bg-blue-600'),
        parentalRating: profile.parentalRating || 'L',
        parentalPin: profile.parentalPin || '',
        autoPlayNext: profile.autoPlayNext,
      });
      setShowEditModal(true);
    } else {
      if (profile.parentalPin) {
        setSelectedProfile(profile);
        setPinCurrent('');
        setPinError('');
        setShowPinModal(true);
      } else {
        onSelect(profile);
      }
    }
  };

  const handlePinSubmit = async () => {
    if (!selectedProfile) return;
    if (verifyParentalPin(selectedProfile, pinCurrent)) {
      playSelectSound();
      setShowPinModal(false);
      onSelect(selectedProfile);
    } else {
      playBackSound();
      setPinError('PIN Incorreto');
      setPinCurrent('');
    }
  };

  const handleSaveProfile = async () => {
    if (!user || !formData.name?.trim()) return;
    playSelectSound();
    setSaveError(null);
    try {
      if (selectedProfile) {
        const updated = await updateProfile(selectedProfile.id, user.id, {
          name: formData.name,
          isKids: formData.isKids,
          avatarColor: formData.avatarColor,
          parentalRating: formData.parentalRating,
          parentalPin: formData.parentalPin,
        });
        if (updated) {
          setProfiles(prev => prev.map(p => p.id === updated.id ? updated : p));
          setShowEditModal(false);
          setSelectedProfile(null);
          resetForm();
        } else {
          setSaveError('Não foi possível salvar. Tente novamente.');
        }
      } else {
        const newProfile = await createProfile(user.id, {
          name: formData.name,
          isKids: formData.isKids || false,
          avatarColor: formData.avatarColor,
          parentalRating: formData.parentalRating,
          parentalPin: formData.parentalPin,
        });
        if (newProfile) {
          setProfiles(prev => [...prev, newProfile]);
          setShowEditModal(false);
          setSelectedProfile(null);
          resetForm();
        } else {
          setSaveError('Não foi possível criar o perfil. Tente novamente.');
        }
      }
    } catch (error) {
      console.error('Erro ao salvar perfil:', error);
      setSaveError('Erro ao salvar. Tente novamente.');
    }
  };

  const handleDeleteProfile = async () => {
    if (!selectedProfile) return;
    if (window.confirm(`Tem certeza que deseja excluir o perfil ${selectedProfile.name}?`)) {
      const ok = await deleteProfile(selectedProfile.id, selectedProfile.avatar);
      if (ok) {
        setProfiles(prev => prev.filter(p => p.id !== selectedProfile.id));
        setShowEditModal(false);
        setSelectedProfile(null);
      } else {
        setSaveError('Não foi possível excluir o perfil.');
      }
    }
  };

  const resetForm = () => {
    setFormData({ name: '', isKids: false, avatarColor: AVATAR_COLORS?.[0] ?? 'bg-blue-600', parentalRating: 'L', parentalPin: '' });
  };

  const toggleEditMode = () => { setIsEditMode(!isEditMode); playSelectSound(); };

  useEffect(() => {
    if (!showPinModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        if (pinCurrent.length < 4) { setPinCurrent(prev => prev + e.key); playNavigateSound(); }
      } else if (e.key === 'Backspace') { setPinCurrent(prev => prev.slice(0, -1)); playBackSound(); }
      else if (e.key === 'Enter') { if (pinCurrent.length === 4) handlePinSubmit(); }
      else if (e.key === 'Escape') { setShowPinModal(false); setPinCurrent(''); }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showPinModal, pinCurrent, selectedProfile]);


  return (
    <div
      className="fixed inset-0 flex items-center justify-center overflow-hidden font-sans antialiased"
      data-nav-row="0"
      style={{
        background: 'radial-gradient(circle at center, #2d1b4d 0%, #0a0a0c 100%)',
      }}
    >
      {/* Main container — visionOS glass style */}
      <main className="relative z-10 w-full max-w-4xl p-6 flex flex-col items-center">
        <motion.section
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="w-full rounded-[40px] px-8 py-12 flex flex-col items-center gap-12"
          style={{
            background: 'rgba(28, 28, 30, 0.6)',
            backdropFilter: 'blur(40px) saturate(180%)',
            WebkitBackdropFilter: 'blur(40px) saturate(180%)',
            border: '1px solid rgba(255, 255, 255, 0.15)',
            boxShadow: '0 8px 32px 0 rgba(0, 0, 0, 0.8)',
          }}
        >
          {/* Header — Logo + título */}
          <header className="text-center space-y-4">
            <div className="flex items-center justify-center gap-1">
              <span
                className="text-5xl font-black tracking-tighter italic"
                style={{
                  background: 'linear-gradient(180deg, #FFFFFF 0%, #A1A1A1 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                }}
              >
                RED
              </span>
              <span className="text-5xl font-black tracking-tighter text-[#E50914] italic">X</span>
            </div>
            <p className="text-xs uppercase tracking-[0.3em] text-gray-400 font-medium">
              Quem está assistindo?
            </p>
          </header>

          {/* Profiles grid */}
          <div className="flex flex-wrap justify-center gap-10 w-full">
            {loading ? (
              <div className="flex items-center gap-3 py-8">
                <Loader2 size={24} className="animate-spin text-[#E50914]" />
                <span className="text-white/40 text-lg font-medium">Carregando...</span>
              </div>
            ) : loadError ? (
              <div className="flex flex-col items-center gap-4 py-8">
                <p className="text-red-400 text-sm text-center">{loadError}</p>
                <button
                  onClick={() => loadProfiles()}
                  className="px-6 py-2.5 rounded-2xl font-semibold text-white/90 transition-all duration-200 hover:bg-white/10"
                  style={{
                    background: 'rgba(255,255,255,0.06)',
                    backdropFilter: 'blur(12px)',
                    WebkitBackdropFilter: 'blur(12px)',
                    border: '1px solid rgba(255,255,255,0.12)',
                  }}
                >
                  Tentar novamente
                </button>
              </div>
            ) : (
              <>
                {profiles.map((profile, idx) => (
                  <motion.div
                    key={profile?.id ?? `profile-${idx}`}
                    role="button"
                    tabIndex={0}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: idx * 0.1 }}
                    className="group flex flex-col items-center gap-4 cursor-pointer"
                    style={{ transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)' }}
                    onClick={() => handleProfileClick(profile)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleProfileClick(profile); } }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)';
                      e.currentTarget.style.transform = 'scale(1.05)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'transparent';
                      e.currentTarget.style.transform = 'scale(1)';
                    }}
                    data-nav-item
                    data-nav-col={idx}
                  >
                    <div className="relative p-1 rounded-2xl border-2 border-white/20 group-hover:border-white/50 transition-colors">
                      <div className="w-32 h-32 rounded-xl overflow-hidden shadow-2xl relative">
                        {profile.avatar ? (
                          <img
                            src={profile.avatar}
                            alt={profile.name}
                            className="w-full h-full object-cover scale-150 translate-y-2 group-hover:scale-[1.6] group-hover:translate-y-2 transition-transform duration-300"
                          />
                        ) : (
                          <div className={`w-full h-full ${profile.avatarColor || 'bg-gray-600'} flex items-center justify-center`}>
                            <span className="text-4xl font-bold uppercase text-white/90">{profile.name?.[0] || '?'}</span>
                          </div>
                        )}

                        <AnimatePresence>
                          {isEditMode && (
                            <motion.div
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              className="absolute inset-0 bg-black/50 flex items-center justify-center"
                            >
                              <Pencil size={24} className="text-white" />
                            </motion.div>
                          )}
                        </AnimatePresence>

                        {!isEditMode && profile.parentalPin && (
                          <div className="absolute top-2 right-2 p-1.5 rounded-full bg-black/60 border border-white/10">
                            <Lock size={10} className="text-white/80" />
                          </div>
                        )}

                        {profile.isKids && (
                          <div className="absolute bottom-0 left-0 right-0 py-1 text-center text-[9px] uppercase font-bold tracking-widest text-white/90 bg-gradient-to-t from-black/70 to-transparent">
                            KIDS
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="text-center">
                      <span className="block text-white text-lg font-medium group-hover:scale-110 transition-transform">{profile.name}</span>
                      <span className="text-[10px] uppercase tracking-widest text-gray-500 font-bold">
                        {profile.isKids ? 'Modo Kids' : idx === 0 ? 'Principal' : 'Membro'}
                      </span>
                    </div>
                  </motion.div>
                ))}

                {profiles.length < 5 && (
                  <div
                    role="button"
                    tabIndex={0}
                    className="group flex flex-col items-center gap-4 cursor-pointer"
                    onClick={() => { resetForm(); setSelectedProfile(null); setSaveError(null); setShowEditModal(true); playSelectSound(); }}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); resetForm(); setSelectedProfile(null); setSaveError(null); setShowEditModal(true); playSelectSound(); } }}
                    data-nav-item
                    data-nav-col={profiles.length}
                  >
                    <div className="w-32 h-32 rounded-2xl border-2 border-dashed border-white/20 flex items-center justify-center group-hover:bg-white/5 transition-all">
                      <Plus size={40} className="text-white/30 group-hover:text-white/60 transition-colors" />
                    </div>
                    <div className="text-center">
                      <span className="block text-gray-400 text-lg font-medium group-hover:text-white transition-colors">Adicionar</span>
                      <span className="text-[10px] uppercase tracking-widest text-gray-500 font-bold">Novo Perfil</span>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Footer — Gerenciar Perfis (glass button) */}
          <footer className="w-full max-w-md pt-4">
            <button
              className="w-full py-4 px-8 text-white font-bold rounded-2xl shadow-lg transition-all active:scale-95 text-center uppercase tracking-wider text-sm outline-none focus:ring-2 focus:ring-white/20"
              style={{
                background: 'rgba(255, 255, 255, 0.1)',
                backdropFilter: 'blur(10px)',
                WebkitBackdropFilter: 'blur(10px)',
                border: '1px solid rgba(255, 255, 255, 0.2)',
              }}
              onClick={toggleEditMode}
              onFocus={() => playNavigateSound()}
              onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255, 255, 255, 0.2)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)'; }}
            >
              {isEditMode ? 'Concluído' : 'Gerenciar Perfis'}
            </button>
          </footer>
        </motion.section>
      </main>

      {/* ===== PIN Modal — estilo Login glass ===== */}
      <AnimatePresence>
        {showPinModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center"
            style={{ backdropFilter: 'blur(20px)', background: 'rgba(0,0,0,0.6)' }}
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="rounded-[28px] p-8 max-w-sm w-full mx-5 flex flex-col items-center gap-5"
              style={{
                background: 'linear-gradient(135deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0.02) 100%)',
                backdropFilter: 'blur(60px) saturate(1.8)',
                WebkitBackdropFilter: 'blur(60px) saturate(1.8)',
                border: '1px solid rgba(255,255,255,0.1)',
                boxShadow: '0 24px 80px rgba(0,0,0,0.6), 0 2px 0 rgba(255,255,255,0.06) inset',
              }}
            >
              <div
                className="w-14 h-14 rounded-2xl flex items-center justify-center mb-1"
                style={{
                  background: 'rgba(255,255,255,0.06)',
                  backdropFilter: 'blur(12px)',
                  border: '1px solid rgba(255,255,255,0.12)',
                }}
              >
                <Lock size={22} className="text-white/80" />
              </div>
              <h3 className="text-lg font-semibold text-white">PIN do Perfil</h3>
              <p className="text-white/40 text-center text-[12px] leading-relaxed">
                Digite o PIN de 4 dígitos para acessar <span className="text-white/90 font-medium">{selectedProfile?.name}</span>
              </p>

              <div className="flex gap-3 my-3">
                {[0, 1, 2, 3].map(i => (
                  <div
                    key={i}
                    className="w-12 h-14 rounded-2xl flex items-center justify-center text-xl font-bold transition-all duration-200"
                    style={{
                      border: `1px solid ${pinError ? 'rgba(248,113,113,0.5)' : i < pinCurrent.length ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.06)'}`,
                      background: i < pinCurrent.length ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.04)',
                    }}
                  >
                    <span className={i < pinCurrent.length ? 'text-white' : 'text-transparent'}>{'•'}</span>
                  </div>
                ))}
              </div>

              {pinError && (
                <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="text-red-400 font-medium text-[12px]">
                  {pinError}
                </motion.p>
              )}

              <button
                onClick={() => { setShowPinModal(false); setPinCurrent(''); }}
                className="text-white/30 hover:text-white/60 mt-2 text-[11px] uppercase tracking-[0.2em] font-medium transition-colors duration-200"
              >
                Cancelar
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ===== Edit/Create Modal — estilo Login glass ===== */}
      <AnimatePresence>
        {showEditModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto py-10"
            style={{ backdropFilter: 'blur(20px)', background: 'rgba(0,0,0,0.6)' }}
          >
            <motion.div
              initial={{ y: 30, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 30, opacity: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="w-full max-w-4xl p-10 md:p-14 rounded-[28px] relative mx-5"
              style={{
                background: 'linear-gradient(135deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0.02) 100%)',
                backdropFilter: 'blur(60px) saturate(1.8)',
                WebkitBackdropFilter: 'blur(60px) saturate(1.8)',
                border: '1px solid rgba(255,255,255,0.1)',
                boxShadow: '0 24px 80px rgba(0,0,0,0.6), 0 2px 0 rgba(255,255,255,0.06) inset',
              }}
            >
              {/* Close button — estilo Login */}
              <button
                className="absolute top-5 right-5 text-white/30 hover:text-white/70 transition-colors duration-200 p-2 rounded-full hover:bg-white/[0.05]"
                onClick={() => { setShowEditModal(false); setSaveError(null); }}
              >
                <X size={20} />
              </button>

              <div className="flex flex-col md:flex-row gap-10">
                {/* Avatar side */}
                <div className="flex flex-col items-center gap-5 min-w-[180px]">
                  <div
                    className={`w-36 h-36 rounded-[22px] overflow-hidden flex items-center justify-center relative ${formData.avatarColor || 'bg-blue-600'}`}
                    style={{ boxShadow: '0 12px 40px rgba(0,0,0,0.5)' }}
                  >
                    {formData.avatar ? (
                      <img src={formData.avatar} alt="Avatar" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-5xl font-bold uppercase text-white/80 drop-shadow-lg">{formData.name?.[0] || '?'}</span>
                    )}
                    {formData.isKids && (
                      <div
                        className="absolute bottom-0 left-0 right-0 py-1 text-center text-[9px] uppercase font-bold tracking-wider text-white/90"
                        style={{ background: 'linear-gradient(0deg, rgba(0,0,0,0.6) 0%, transparent 100%)' }}
                      >
                        Kids
                      </div>
                    )}
                  </div>

                  {/* Color picker */}
                  <div className="grid grid-cols-4 gap-2.5">
                    {AVATAR_COLORS.map(color => (
                      <button
                        key={color}
                        onClick={() => setFormData(prev => ({ ...prev, avatarColor: color, avatar: undefined }))}
                        className={`w-8 h-8 rounded-full ${color} transition-all duration-200 hover:scale-110 ${formData.avatarColor === color ? 'ring-2 ring-white ring-offset-2 ring-offset-transparent scale-110' : 'opacity-50 hover:opacity-100'}`}
                      />
                    ))}
                  </div>
                </div>

                {/* Form side */}
                <div className="flex-1 flex flex-col gap-5">
                  <h2 className="text-xl font-semibold text-white tracking-tight">
                    {selectedProfile ? 'Editar Perfil' : 'Novo Perfil'}
                  </h2>
                  {saveError && (
                    <p className="text-red-400 text-sm">{saveError}</p>
                  )}

                  {/* Name — estilo Login */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] uppercase font-bold text-white/40 tracking-[0.2em] ml-1">Nome</label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={e => setFormData(prev => ({ ...prev, name: e.target.value }))}
                      className="w-full rounded-2xl py-3 px-4 text-[13px] font-medium text-white placeholder-white/15 outline-none transition-all duration-300 focus:ring-1 focus:ring-white/20"
                      style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)' }}
                      placeholder="Nome do perfil"
                    />
                  </div>

                  {/* Toggle cards — estilo Login */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <button
                      className="flex items-center gap-3 p-3.5 rounded-2xl text-left transition-all duration-200 hover:bg-white/[0.03]"
                      style={{
                        background: 'rgba(255,255,255,0.04)',
                        border: formData.isKids ? '1px solid rgba(34,197,94,0.3)' : '1px solid rgba(255,255,255,0.06)',
                      }}
                      onClick={() => setFormData(prev => ({ ...prev, isKids: !prev.isKids }))}
                    >
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors duration-200 ${formData.isKids ? 'bg-green-500/20 text-green-400' : 'bg-white/[0.06] text-white/25'}`}>
                        <Baby size={18} />
                      </div>
                      <div>
                        <div className="text-[13px] font-medium text-white/80">Perfil Kids</div>
                        <div className="text-[10px] text-white/25">Conteúdo até 12 anos</div>
                      </div>
                      <div className={`ml-auto w-10 h-5 rounded-full relative transition-colors duration-200 ${formData.isKids ? 'bg-green-500/50' : 'bg-white/10'}`}>
                        <div className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform duration-200 ${formData.isKids ? 'translate-x-5' : ''}`} />
                      </div>
                    </button>

                    <button
                      className="flex items-center gap-3 p-3.5 rounded-2xl text-left transition-all duration-200 hover:bg-white/[0.03]"
                      style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)' }}
                      onClick={() => setFormData(prev => ({ ...prev, autoPlayNext: !prev.autoPlayNext }))}
                    >
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors duration-200 ${formData.autoPlayNext ? 'bg-white/10 text-white/80' : 'bg-white/[0.06] text-white/25'}`}>
                        <Check size={16} className={formData.autoPlayNext ? 'opacity-100' : 'opacity-0'} />
                      </div>
                      <div>
                        <div className="text-[13px] font-medium text-white/80">Autoplay</div>
                        <div className="text-[10px] text-white/25">Próximo episódio</div>
                      </div>
                    </button>
                  </div>

                  {/* Divider */}
                  <div className="h-px bg-white/[0.06] my-1" />

                  {/* Parental controls */}
                  <div className="flex flex-col gap-4">
                    <h3 className="text-[13px] font-semibold text-white/70 flex items-center gap-2">
                      <Lock size={14} className="text-white/60" />
                      Controle Parental
                    </h3>

                    <div className="flex flex-col gap-2">
                      <label className="text-[10px] uppercase font-bold text-white/30 tracking-[0.2em] ml-1">
                        Classificação Etária Máxima
                      </label>
                      <div className="flex gap-2 overflow-x-auto pb-1">
                        {PARENTAL_RATINGS.map(rating => (
                          <button
                            key={rating.value}
                            onClick={() => setFormData(prev => ({ ...prev, parentalRating: rating.value }))}
                            className={`px-3 py-1.5 rounded-xl text-[12px] font-bold min-w-[46px] transition-all duration-200 ${formData.parentalRating === rating.value ? 'ring-1 ring-white/40 scale-105 opacity-100' : 'opacity-35 hover:opacity-70'} ${rating.color}`}
                            title={rating.description}
                          >
                            {rating.label}
                          </button>
                        ))}
                      </div>
                      <p className="text-[10px] text-white/25 ml-1">
                        {PARENTAL_RATINGS.find(r => r.value === formData.parentalRating)?.description}
                      </p>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-[10px] uppercase font-bold text-white/30 tracking-[0.2em] ml-1">
                        PIN de Bloqueio (4 dígitos)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        pattern="[0-9]*"
                        value={formData.parentalPin}
                        onChange={e => {
                          const val = e.target.value.replace(/\D/g, '');
                          if (val.length <= 4) setFormData(prev => ({ ...prev, parentalPin: val }));
                        }}
                        className="w-28 rounded-2xl py-2.5 px-4 text-center tracking-[0.5em] font-mono text-[15px] font-medium text-white placeholder-white/15 outline-none transition-all duration-300 focus:ring-1 focus:ring-white/20"
                        style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)' }}
                        placeholder="----"
                      />
                      <p className="text-[10px] text-white/25 ml-1">Deixe em branco para remover o PIN.</p>
                    </div>
                  </div>

                  {/* Action buttons */}
                  <div className="flex items-center gap-3 pt-4 mt-2 border-t border-white/[0.06]">
                    <button
                      onClick={handleSaveProfile}
                      className="relative px-7 py-2.5 rounded-2xl text-[12px] font-bold uppercase tracking-[0.1em] transition-all duration-200"
                      style={{
                        background: 'rgba(255,255,255,0.08)',
                        backdropFilter: 'blur(12px)',
                        WebkitBackdropFilter: 'blur(12px)',
                        border: '1px solid rgba(255,255,255,0.15)',
                        color: 'rgba(255,255,255,0.95)',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'rgba(255,255,255,0.12)';
                        e.currentTarget.style.borderColor = 'rgba(255,255,255,0.2)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'rgba(255,255,255,0.08)';
                        e.currentTarget.style.borderColor = 'rgba(255,255,255,0.15)';
                      }}
                    >
                      Salvar
                    </button>
                    <button
                      onClick={() => { setShowEditModal(false); setSaveError(null); }}
                      className="px-7 py-2.5 rounded-2xl text-[12px] font-bold uppercase tracking-[0.1em] text-white/40 hover:text-white/70 transition-all duration-200"
                      style={{ border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.03)' }}
                    >
                      Cancelar
                    </button>

                    {selectedProfile && (
                      <button
                        onClick={handleDeleteProfile}
                        className="ml-auto flex items-center gap-2 px-5 py-2.5 rounded-2xl text-[12px] font-medium text-red-400/60 hover:text-red-400 hover:bg-red-500/[0.08] transition-all duration-200"
                        style={{ border: '1px solid rgba(239,68,68,0.1)' }}
                      >
                        <Trash2 size={14} /> Excluir
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Profiles;
