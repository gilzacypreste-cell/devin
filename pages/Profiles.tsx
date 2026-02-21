import React, { useState, useEffect, useCallback } from 'react';
import { UserProfile } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { useSpatialNav } from '../hooks/useSpatialNavigation';
import { createProfile, getProfiles, updateProfile, deleteProfile, AVATAR_COLORS, PARENTAL_RATINGS, verifyParentalPin } from '../services/profileService';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Pencil, Lock, Baby, Trash2, Check, X, Loader2 } from 'lucide-react';
import { playSelectSound, playNavigateSound, playBackSound } from '../utils/soundEffects';

interface ProfilesProps {
  onSelect: (profile: UserProfile) => void;
}

const Profiles: React.FC<ProfilesProps> = ({ onSelect }) => {
  const { user } = useAuth();
  const { setPosition } = useSpatialNav();

  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [isEditMode, setIsEditMode] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState<UserProfile | null>(null);
  const [showPinModal, setShowPinModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [pinCurrent, setPinCurrent] = useState('');
  const [pinError, setPinError] = useState('');
  const [formData, setFormData] = useState<Partial<UserProfile>>({
    name: '',
    isKids: false,
    avatarColor: AVATAR_COLORS[0],
    parentalRating: 'L',
    parentalPin: '',
    autoPlayNext: true,
  });

  const loadProfiles = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    try {
      setLoading(true);
      const data = await Promise.race([
        getProfiles(user.id),
        new Promise<UserProfile[]>((_, reject) => setTimeout(() => reject(new Error('Timeout')), 10000)),
      ]);
      setProfiles(data || []);
    } catch {
      setProfiles([]);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { loadProfiles(); }, [loadProfiles]);

  useEffect(() => {
    if (!loading && profiles.length > 0) {
      setTimeout(() => {
        setPosition(0, 0);
        const firstBtn = document.querySelector('[data-nav-item]') as HTMLElement;
        if (firstBtn) firstBtn.focus();
      }, 100);
    }
  }, [loading, profiles, setPosition]);

  const handleProfileClick = (profile: UserProfile) => {
    if (!profile) return;
    playSelectSound();
    if (isEditMode) {
      setSelectedProfile(profile);
      setFormData({
        name: profile.name,
        isKids: profile.isKids,
        avatarColor: profile.avatarColor || AVATAR_COLORS[0],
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
    try {
      if (selectedProfile) {
        const updated = await updateProfile(selectedProfile.id, user.id, {
          name: formData.name,
          isKids: formData.isKids,
          avatarColor: formData.avatarColor,
          parentalRating: formData.parentalRating,
          parentalPin: formData.parentalPin,
        });
        if (updated) setProfiles(prev => prev.map(p => p.id === updated.id ? updated : p));
      } else {
        const newProfile = await createProfile(user.id, {
          name: formData.name,
          isKids: formData.isKids || false,
          avatarColor: formData.avatarColor,
          parentalRating: formData.parentalRating,
          parentalPin: formData.parentalPin,
        });
        if (newProfile) setProfiles(prev => [...prev, newProfile]);
      }
      setShowEditModal(false);
      setSelectedProfile(null);
      resetForm();
    } catch (error) {
      console.error('Erro ao salvar perfil:', error);
    }
  };

  const handleDeleteProfile = async () => {
    if (!selectedProfile) return;
    if (window.confirm(`Tem certeza que deseja excluir o perfil ${selectedProfile.name}?`)) {
      await deleteProfile(selectedProfile.id);
      setProfiles(prev => prev.filter(p => p.id !== selectedProfile.id));
      setShowEditModal(false);
      setSelectedProfile(null);
    }
  };

  const resetForm = () => {
    setFormData({ name: '', isKids: false, avatarColor: AVATAR_COLORS[0], parentalRating: 'L', parentalPin: '' });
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
      className="fixed inset-0 flex items-center justify-center overflow-hidden font-sans"
      data-nav-row="0"
      style={{
        background: 'radial-gradient(ellipse at 30% 20%, rgba(40,20,60,0.6) 0%, transparent 50%), radial-gradient(ellipse at 70% 80%, rgba(20,10,40,0.4) 0%, transparent 50%), linear-gradient(180deg, #0a0a12 0%, #0d0b18 40%, #090910 100%)',
      }}
    >
      {/* Ambient light orbs — igual Login */}
      <div
        className="absolute top-[-20%] left-[-10%] w-[600px] h-[600px] rounded-full opacity-[0.07] pointer-events-none"
        style={{ background: 'radial-gradient(circle, #E50914 0%, transparent 70%)' }}
      />
      <div
        className="absolute bottom-[-20%] right-[-10%] w-[500px] h-[500px] rounded-full opacity-[0.04] pointer-events-none"
        style={{ background: 'radial-gradient(circle, #6366f1 0%, transparent 70%)' }}
      />

      {/* Main glass card — layout Login */}
      <div className="relative z-10 w-full max-w-[900px] px-5" style={{ transform: 'scale(0.85)' }}>
        <div
          className="rounded-[28px] p-8 flex flex-col gap-6"
          style={{
            background: 'linear-gradient(135deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0.02) 100%)',
            backdropFilter: 'blur(60px) saturate(1.8)',
            WebkitBackdropFilter: 'blur(60px) saturate(1.8)',
            border: '1px solid rgba(255,255,255,0.1)',
            boxShadow: '0 24px 80px rgba(0,0,0,0.6), 0 2px 0 rgba(255,255,255,0.06) inset, 0 -1px 0 rgba(0,0,0,0.3) inset',
          }}
        >
          {/* Logo + título — igual Login */}
          <div className="flex flex-col items-center gap-3 pt-2">
            <img
              src="/logored.png"
              alt="REDX"
              className="h-12 w-auto object-contain drop-shadow-[0_2px_20px_rgba(229,9,20,0.3)]"
            />
            <p className="text-[11px] font-medium tracking-[0.3em] uppercase text-white/30">
              Quem está assistindo?
            </p>
          </div>

          {/* Perfis */}
          <div className="flex flex-row items-start justify-center gap-6 lg:gap-8 w-full overflow-x-auto pb-6 hide-scrollbar min-h-[220px]">
            {loading ? (
              <div className="flex items-center gap-3 py-12 w-full justify-center">
                <Loader2 size={24} className="animate-spin text-white/60" />
                <span className="text-white/40 text-sm font-medium">Carregando...</span>
              </div>
            ) : (
              <>
                {profiles.map((profile, idx) => (
                  <motion.div
                    key={profile.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: idx * 0.1 }}
                    className="profile-select-card group flex flex-col items-center min-w-[84px] text-center cursor-pointer flex-shrink-0 outline-none focus:outline-none rounded-2xl"
                    onClick={() => handleProfileClick(profile)}
                    tabIndex={0}
                    data-nav-item
                    data-nav-col={idx}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleProfileClick(profile); } }}
                  >
                    <div
                      className="w-[67px] h-[67px] rounded-xl mb-3 overflow-hidden transition-all duration-200"
                      style={{
                        background: 'linear-gradient(135deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0.02) 100%)',
                        backdropFilter: 'blur(10px)',
                        boxShadow: '0 2px 12px rgba(0,0,0,0.2)',
                      }}
                    >
                      <div className="w-full h-full rounded-[10px] overflow-hidden relative group-hover:scale-105 transition-transform duration-300">
                        {profile.avatar ? (
                          <img
                            src={profile.avatar}
                            alt={profile.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className={`w-full h-full ${profile.avatarColor || 'bg-gray-600'} flex items-center justify-center`}>
                            <span className="text-2xl font-bold uppercase text-white/90">{profile.name?.[0] || '?'}</span>
                          </div>
                        )}

                        <AnimatePresence>
                          {isEditMode && (
                            <motion.div
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              className="absolute inset-0 bg-black/60 flex items-center justify-center backdrop-blur-sm"
                            >
                              <span className="material-symbols-outlined text-white text-2xl">edit</span>
                            </motion.div>
                          )}
                        </AnimatePresence>

                        {!isEditMode && profile.parentalPin && (
                          <div className="absolute top-1 right-1 p-1 rounded-full bg-black/50 backdrop-blur-md border border-white/10">
                            <Lock size={10} className="text-white/70" />
                          </div>
                        )}

                        {profile.isKids && (
                          <div className="absolute bottom-0 left-0 right-0 py-0.5 text-center text-[9px] uppercase font-bold tracking-widest text-white/90 bg-gradient-to-t from-black/60 to-transparent">
                            KIDS
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="space-y-0.5">
                      <h2 className="text-[11px] font-medium text-white group-hover:text-white/90 transition-colors">{profile.name}</h2>
                      <p className="text-white/40 text-[9px] tracking-wider uppercase">
                        {profile.isKids ? 'Modo Kids' : idx === 0 ? 'Principal' : 'Membro'}
                      </p>
                      {isEditMode && (
                        <span
                          className="material-symbols-outlined text-white/60 hover:text-white cursor-pointer text-sm inline-block mt-1"
                          onClick={(e) => { e.stopPropagation(); handleProfileClick(profile); }}
                        >
                          edit
                        </span>
                      )}
                    </div>
                  </motion.div>
                ))}

                {profiles.length < 5 && (
                  <div
                    className="profile-select-card group flex flex-col items-center min-w-[84px] text-center cursor-pointer flex-shrink-0 outline-none focus:outline-none rounded-2xl"
                    onClick={() => { resetForm(); setSelectedProfile(null); setShowEditModal(true); playSelectSound(); }}
                    tabIndex={0}
                    data-nav-item
                    data-nav-col={profiles.length}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); resetForm(); setSelectedProfile(null); setShowEditModal(true); playSelectSound(); } }}
                  >
                    <div
                      className="w-[67px] h-[67px] rounded-xl flex items-center justify-center mb-3 transition-all duration-200"
                      style={{
                        background: 'linear-gradient(135deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0.02) 100%)',
                        backdropFilter: 'blur(10px)',
                        boxShadow: '0 2px 12px rgba(0,0,0,0.2)',
                      }}
                    >
                      <span className="material-symbols-outlined text-2xl text-white/20 group-hover:text-white/50 group-hover:scale-110 transition-all">add</span>
                    </div>
                    <div className="space-y-0.5">
                      <h2 className="text-[11px] font-medium text-white/40 group-hover:text-white/60 transition-colors">Adicionar</h2>
                      <p className="text-white/20 text-[9px] tracking-wider uppercase">Novo Perfil</p>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Botão Gerenciar — estilo Login (submit) */}
          <button
            onClick={toggleEditMode}
            onFocus={() => playNavigateSound()}
            tabIndex={0}
            data-nav-item
            data-nav-col={profiles.length + 1}
            className="relative w-full py-3.5 rounded-2xl font-bold text-[13px] tracking-wide flex items-center justify-center gap-2.5 transition-all duration-300 overflow-hidden group"
            style={{
              background: isEditMode
                ? 'rgba(255,255,255,0.08)'
                : 'linear-gradient(135deg, rgba(229,9,20,0.9) 0%, rgba(178,7,16,0.9) 100%)',
              boxShadow: isEditMode ? 'none' : '0 8px 32px rgba(229,9,20,0.25), 0 2px 0 rgba(255,255,255,0.1) inset',
              border: '1px solid rgba(255,255,255,0.1)',
              color: '#ffffff',
            }}
          >
            <span className="relative z-10">
              {isEditMode ? 'Concluído' : 'Gerenciar Perfis'}
            </span>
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

      {/* ===== PIN Modal ===== */}
      <AnimatePresence>
        {showPinModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70"
            style={{ backdropFilter: 'blur(20px)' }}
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="p-8 rounded-[28px] max-w-sm w-full mx-5 flex flex-col items-center gap-5"
              style={{
                background: 'linear-gradient(135deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0.02) 100%)',
                backdropFilter: 'blur(60px) saturate(1.8)',
                WebkitBackdropFilter: 'blur(60px) saturate(1.8)',
                border: '1px solid rgba(255,255,255,0.1)',
                boxShadow: '0 24px 80px rgba(0,0,0,0.6), 0 2px 0 rgba(255,255,255,0.06) inset',
              }}
            >
              <div
                className="w-14 h-14 rounded-full flex items-center justify-center mb-1"
                style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.12)' }}
              >
                <Lock size={22} className="text-white/70" />
              </div>
              <h3 className="text-lg font-semibold text-white">PIN do Perfil</h3>
              <p className="text-white/30 text-center text-[12px] leading-relaxed">
                Digite o PIN de 4 dígitos para acessar <span className="text-white/80 font-medium">{selectedProfile?.name}</span>
              </p>

              <div className="flex gap-3 my-3">
                {[0, 1, 2, 3].map(i => (
                  <div
                    key={i}
                    className="vision-glass-input w-12 h-14 rounded-2xl flex items-center justify-center text-xl font-bold transition-all duration-200"
                    style={{
                      borderColor: pinError
                        ? 'rgba(248,113,113,0.5)'
                        : i < pinCurrent.length
                          ? 'rgba(255,255,255,0.2)'
                          : 'rgba(255,255,255,0.06)',
                      background: i < pinCurrent.length ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.04)',
                    }}
                  >
                    <span className={i < pinCurrent.length ? 'text-white' : 'text-transparent'}>
                      {'•'}
                    </span>
                  </div>
                ))}
              </div>

              {pinError && (
                <motion.p
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-red-400 font-medium text-[12px]"
                >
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

      {/* ===== Edit/Create Modal ===== */}
      <AnimatePresence>
        {showEditModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 overflow-y-auto py-10"
            style={{ backdropFilter: 'blur(20px)' }}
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
              {/* Close button */}
              <button
                className="absolute top-5 right-5 text-white/20 hover:text-white/60 transition-colors duration-200 p-2 rounded-full hover:bg-white/[0.05]"
                onClick={() => setShowEditModal(false)}
              >
                <X size={20} />
              </button>

              <div className="flex flex-col md:flex-row gap-10">
                {/* Avatar side */}
                <div className="flex flex-col items-center gap-5 min-w-[180px]">
                  <div
                    className={`w-36 h-36 rounded-[22px] overflow-hidden flex items-center justify-center relative ${formData.avatarColor}`}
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

                  {/* Name */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] uppercase font-bold text-white/30 tracking-[0.2em] ml-1">Nome</label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={e => setFormData(prev => ({ ...prev, name: e.target.value }))}
                      className="vision-glass-input w-full rounded-2xl py-3 px-4 text-[13px] font-medium text-white placeholder-white/15 outline-none transition-all duration-300 focus:ring-1 focus:ring-white/20"
                      placeholder="Nome do perfil"
                    />
                  </div>

                  {/* Toggle cards */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <button
                      className="vision-glass-input flex items-center gap-3 p-3.5 rounded-2xl text-left transition-all duration-200 hover:bg-white/[0.03]"
                      style={{ border: formData.isKids ? '1px solid rgba(34,197,94,0.3)' : '1px solid rgba(255,255,255,0.06)' }}
                      onClick={() => setFormData(prev => ({ ...prev, isKids: !prev.isKids }))}
                      tabIndex={0}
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
                      className="vision-glass-input flex items-center gap-3 p-3.5 rounded-2xl text-left transition-all duration-200 hover:bg-white/[0.03]"
                      onClick={() => setFormData(prev => ({ ...prev, autoPlayNext: !prev.autoPlayNext }))}
                      tabIndex={0}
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
                      <Lock size={14} className="text-[#c41a1a]" />
                      Controle Parental
                    </h3>

                    <div className="flex flex-col gap-2">
                      <label className="text-[10px] uppercase font-bold text-white/30 tracking-[0.2em] ml-1">
                        Classificacao Etaria Maxima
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
                        PIN de Bloqueio (4 digitos)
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
                        className="vision-glass-input w-28 rounded-2xl py-2.5 px-4 text-center tracking-[0.5em] font-mono text-[15px] font-medium text-white placeholder-white/15 outline-none transition-all duration-300 focus:ring-1 focus:ring-white/20"
                        placeholder="----"
                      />
                      <p className="text-[10px] text-white/25 ml-1">Deixe em branco para remover o PIN.</p>
                    </div>
                  </div>

                  {/* Action buttons */}
                  <div className="flex items-center gap-3 pt-4 mt-2 border-t border-white/[0.06]">
                    <button
                      onClick={handleSaveProfile}
                      className="relative px-7 py-2.5 rounded-2xl text-[12px] font-bold uppercase tracking-[0.1em] transition-all duration-150 overflow-hidden group hover:brightness-110"
                      style={{
                        background: '#c41a1a',
                        boxShadow: '0 8px 32px rgba(180,30,30,0.25)',
                        border: '1px solid rgba(255,255,255,0.06)',
                        color: '#f0f0f0',
                      }}
                    >
                      <span className="relative z-10">Salvar</span>
                    </button>
                    <button
                      onClick={() => setShowEditModal(false)}
                      className="px-7 py-2.5 rounded-2xl text-[12px] font-bold uppercase tracking-[0.1em] text-white/40 hover:text-white/70 transition-all duration-200"
                      style={{ border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(18,18,22,0.8)' }}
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

      <style>{`
        .hide-scrollbar::-webkit-scrollbar { display: none; }
        .hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
    </div>
  );
};

export default Profiles;
