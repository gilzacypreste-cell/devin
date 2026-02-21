import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSpatialNav } from '@/hooks/useSpatialNavigation';
import { channelsService, getCachedChannelsSync } from '@/services/channelsService';
import { initEPG } from '@/services/epgService';
import { getBufferPreloadManager } from '@/services/bufferPreloadService';
import { playNavigateSound, playSelectSound, playBackSound } from '@/utils/soundEffects';
import { logger } from '@/utils/logger';
import { Channel } from '@/types';

// Components
import Sidebar from '@/pages/livetv/Sidebar';
import ChannelList from '@/pages/livetv/ChannelList';
import LivePlayerArea from '@/pages/livetv/LivePlayerArea';
import EPGPanel from '@/pages/livetv/EPGPanel';
import ZappingOSD from '@/pages/livetv/ZappingOSD';
import { CATEGORIES } from '@/pages/livetv/constants';

// Canal padrão após vinheta — Globo Vitória ES HD
const DEFAULT_CHANNEL_NAME = 'Globo Vitória ES HD';

const LiveTV: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const navigate = useNavigate();
  // Disable global spatial nav to prevent conflict with our own key handler
  const { setEnabled } = useSpatialNav();
  useEffect(() => {
    setEnabled(false);
    return () => setEnabled(true);
  }, [setEnabled]);

  const [channels, setChannels] = useState<Channel[]>(() => getCachedChannelsSync());
  const [selectedChannel, setSelectedChannel] = useState<Channel | null>(() => {
    const all = getCachedChannelsSync();
    if (all.length === 0) return null;
    const matchDefault = (c: Channel) => {
      const n = c.name.toLowerCase();
      return n.includes('globo') && (n.includes('vitoria') || n.includes('vitória')) && n.includes('es');
    };
    const defaultCh = all.find(matchDefault);
    const lastChannelId = localStorage.getItem('redx_last_channel');
    return defaultCh || all.find(c => c.name === lastChannelId) || all[0] || null;
  });

  // --- STATE ---
  const [activeCategoryId, setActiveCategoryId] = useState('all');
  const [isSidebarExpanded, setIsSidebarExpanded] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // UI States
  const [channelsLoadError, setChannelsLoadError] = useState<string | null>(null);
  const [channelsLoading, setChannelsLoading] = useState(() => getCachedChannelsSync().length === 0);
  const [showVinheta, setShowVinheta] = useState(true); // Vinheta ao abrir (dá tempo de carregar)
  const [isMenuOpen, setIsMenuOpen] = useState(true); // Menu aberto em cima do canal
  const [showChannelGuide, setShowChannelGuide] = useState(false); // EPG Full View
  const [epgReady, setEpgReady] = useState(false);
  const [showZappingOSD, setShowZappingOSD] = useState(false);

  // Focus Management
  const [focusArea, setFocusArea] = useState<'sidebar' | 'channels'>('channels'); // 'sidebar' | 'channels'
  const [focusedCategoryIndex, setFocusedCategoryIndex] = useState(0);
  const [focusedChannelIndex, setFocusedChannelIndex] = useState(0);

  // Refs
  const channelListRef = useRef<HTMLDivElement>(null);
  const zappingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const menuAutoHideRef = useRef<NodeJS.Timeout | null>(null);
  const preloadManager = getBufferPreloadManager();

  // --- DATA LOADING (igual redvscode-clone) ---
  const loadChannels = useCallback(async () => {
    setChannelsLoadError(null);
    const hasCache = getCachedChannelsSync().length > 0;
    if (!hasCache) setChannelsLoading(true);
    try {
      const all = await channelsService.loadChannels((fresh) => setChannels(fresh));
      setChannels(all);
      setChannelsLoadError(null);

      if (all.length > 0) {
        const matchDefault = (c: Channel) => {
          const n = c.name.toLowerCase();
          return n.includes('globo') && (n.includes('vitoria') || n.includes('vitória')) && n.includes('es');
        };
        const defaultCh = all.find(matchDefault);
        const lastChannelId = localStorage.getItem('redx_last_channel');
        const found = defaultCh || all.find(c => c.name === lastChannelId) || all[0];

        setSelectedChannel(prev => {
          if (!prev) return found;
          if (prev.stream_url === found.stream_url && prev.name === found.name) return prev;
          return found;
        });
      }
    } catch (err) {
      setChannelsLoadError('Erro ao carregar canais. Verifique a conexão.');
      console.error('[LiveTV] loadChannels:', err);
    } finally {
      setChannelsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadChannels();
  }, [loadChannels]);

  // EPG deferred: carregar só quando usuário abre o guia ou após vídeo iniciar (libera banda no início)
  useEffect(() => {
    let cancelled = false;
    const onReady = () => { if (!cancelled) setEpgReady(true); };
    if (showChannelGuide) {
      initEPG().then(onReady).catch((e) => logger.warn('[LiveTV] EPG init failed', e));
      return () => { cancelled = true; };
    }
    if (!showVinheta && selectedChannel) {
      const t = setTimeout(() => initEPG().then(onReady).catch((e) => logger.warn('[LiveTV] EPG init failed', e)), 3000);
      return () => { cancelled = true; clearTimeout(t); };
    }
  }, [showChannelGuide, showVinheta, selectedChannel]);

  // --- FILTERING ---
  const filteredChannels = useMemo(() => {
    let result = channels;

    // 1. Category Filter
    if (activeCategoryId !== 'all') {
      const cat = CATEGORIES.find(c => c.id === activeCategoryId);
      if (cat && cat.match) {
        result = result.filter(ch => {
          const chCat = (ch.category || '').toLowerCase();
          const chName = ch.name.toLowerCase();
          return cat.match?.some(m => chCat.includes(m) || chName.includes(m));
        });
      }
    }

    // 2. Search Filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(ch => ch.name.toLowerCase().includes(q));
    }

    return result;
  }, [channels, activeCategoryId, searchQuery]);

  // Adjust focus when list changes
  useEffect(() => {
    if (focusedChannelIndex >= filteredChannels.length && filteredChannels.length > 0) {
      setFocusedChannelIndex(filteredChannels.length - 1);
    }
  }, [filteredChannels.length]);

  // Scroll to focused channel
  useEffect(() => {
    if (isMenuOpen && focusArea === 'channels' && channelListRef.current) {
      const t = setTimeout(() => {
        const item = channelListRef.current?.children[focusedChannelIndex] as HTMLElement;
        if (item) {
          item.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
      }, 50);
      return () => clearTimeout(t);
    }
  }, [focusedChannelIndex, isMenuOpen, focusArea]);

  // --- HANDLERS ---

  const handleChannelSelect = useCallback((channel: Channel) => {
    if (selectedChannel?.name === channel.name) {
      // Toggle Menu if already selected
      setIsMenuOpen(!isMenuOpen);
      return;
    }

    setSelectedChannel(channel);
    localStorage.setItem('redx_last_channel', channel.name);

    // Show OSD
    setShowZappingOSD(true);
    if (zappingTimeoutRef.current) clearTimeout(zappingTimeoutRef.current);
    zappingTimeoutRef.current = setTimeout(() => setShowZappingOSD(false), 5000);

    // Close menu on select? Optional. Let's keep it open if user is browsing
    // But for "TV feel", usually selects and closes or keeps playing preview.
    // Let's keep menu open to browse, but if they want to fullscreen they press Right or Back.
  }, [selectedChannel, isMenuOpen]);

  // Vinheta termina → mostrar canal + menu some após 5s
  const handleVinhetaEnd = useCallback(() => {
    setShowVinheta(false);
    if (menuAutoHideRef.current) clearTimeout(menuAutoHideRef.current);
    menuAutoHideRef.current = setTimeout(() => {
      setIsMenuOpen(false);
      menuAutoHideRef.current = null;
    }, 5000);
  }, []);

  useEffect(() => () => {
    if (menuAutoHideRef.current) clearTimeout(menuAutoHideRef.current);
  }, []);

  // Otimização Avançada: Pre-loading Especulativo & Zapping Preditivo (HTML5 Direct Stream)
  useEffect(() => {
    if (channels.length === 0) return;

    const performPreload = async () => {
      // 1. Pre-load do canal FOCADO (Especulativo)
      // Se o usuário está parado em um canal por > 400ms, assume-se que ele pode clicar.
      const focusedCh = filteredChannels[focusedChannelIndex];
      if (focusedCh && focusedCh.stream_url !== selectedChannel?.stream_url) {
        preloadManager.preloadDirectStream(focusedCh.stream_url, focusedCh.name, 1500);
      }

      // 2. Pre-load dos VIZINHOS (Zapping Preditivo)
      // Prepara o canal de cima e de baixo para trocas ultra-rápidas via Seta Cima/Baixo.
      if (filteredChannels.length > 0) {
        const prevIdx = (focusedChannelIndex - 1 + filteredChannels.length) % filteredChannels.length;
        const nextIdx = (focusedChannelIndex + 1) % filteredChannels.length;

        const prevCh = filteredChannels[prevIdx];
        const nextCh = filteredChannels[nextIdx];

        if (prevCh) preloadManager.preloadDirectStream(prevCh.stream_url, prevCh.name, 1000);
        if (nextCh) preloadManager.preloadDirectStream(nextCh.stream_url, nextCh.name, 1000);
      }
    };

    const t = setTimeout(performPreload, 400);
    return () => {
      clearTimeout(t);
      preloadManager.cancelAll();
    };
  }, [focusedChannelIndex, filteredChannels, selectedChannel, preloadManager]);

  // --- KEYBOARD HANDLING (REMOTE CONTROL) ---
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // 1. Back/Escape
      if (e.key === 'Backspace' || e.key === 'Escape') {
        e.preventDefault();
        if (showChannelGuide) {
          setShowChannelGuide(false);
          playBackSound();
          return;
        }
        if (isMenuOpen) {
          setIsMenuOpen(false);
          playBackSound();
          return;
        }
        if (onBack) {
          onBack();
          playBackSound();
        } else {
          navigate('/');
        }
        return;
      }

      // 2. Menu Closed (Fullscreen Zapping)
      if (!isMenuOpen) {
        if (filteredChannels.length === 0) return;

        if (e.key === 'ArrowUp') { // Next Channel
          playNavigateSound();
          const currentIdx = filteredChannels.findIndex(c => c.name === selectedChannel?.name);
          const nextIdx = (currentIdx + 1) % filteredChannels.length;
          handleChannelSelect(filteredChannels[nextIdx]);
        } else if (e.key === 'ArrowDown') { // Prev Channel
          playNavigateSound();
          const currentIdx = filteredChannels.findIndex(c => c.name === selectedChannel?.name);
          const prevIdx = (currentIdx - 1 + filteredChannels.length) % filteredChannels.length;
          handleChannelSelect(filteredChannels[prevIdx]);
        } else if (e.key === 'ArrowLeft' || e.key === 'Enter') { // Open Menu
          playSelectSound();
          setIsMenuOpen(true);
          setFocusArea('channels');
        } else if (e.key === 'ArrowRight') { // Info / EPG
          setShowChannelGuide(true);
        }
        return;
      }

      // 3. Menu Open (Navigation)
      if (isMenuOpen) {
        if (e.key === 'ArrowUp') {
          playNavigateSound();
          if (focusArea === 'sidebar') {
            setFocusedCategoryIndex(prev => Math.max(0, prev - 1));
          } else {
            setFocusedChannelIndex(prev => Math.max(0, prev - 1));
          }
        } else if (e.key === 'ArrowDown') {
          playNavigateSound();
          if (focusArea === 'sidebar') {
            setFocusedCategoryIndex(prev => Math.min(CATEGORIES.length - 1, prev + 1));
          } else {
            setFocusedChannelIndex(prev => Math.min(filteredChannels.length - 1, prev + 1));
          }
        } else if (e.key === 'ArrowLeft') {
          if (focusArea === 'channels') {
            playNavigateSound();
            setFocusArea('sidebar');
            setIsSidebarExpanded(true);
          }
        } else if (e.key === 'ArrowRight') {
          if (focusArea === 'sidebar') {
            playNavigateSound();
            setFocusArea('channels');
            setIsSidebarExpanded(false);
          } else {
            // Close menu if going right from channels?
            // Or maybe focus EPG button in header?
            // For now, close menu and go fullscreen
            //  setIsMenuOpen(false);
          }
        } else if (e.key === 'Enter') {
          playSelectSound();
          if (focusArea === 'sidebar') {
            const cat = CATEGORIES[focusedCategoryIndex];
            setActiveCategoryId(cat.id);
            setFocusArea('channels');
            setFocusedChannelIndex(0);
            setIsSidebarExpanded(false);
          } else {
            handleChannelSelect(filteredChannels[focusedChannelIndex]);
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isMenuOpen,
    showChannelGuide,
    focusArea,
    focusedCategoryIndex,
    focusedChannelIndex,
    filteredChannels,
    selectedChannel,
    handleChannelSelect,
    onBack,
    navigate
  ]);

  // Sync category selection with focus when pressing Enter (handled in keydown, but Visual feedback needed)
  // Also sync visual focus style

  return (
    <div className="relative w-screen h-screen bg-black overflow-hidden font-sans text-white">

      {/* 1. LAYER: VIDEO PLAYER (Always rendered, Z-Index 0) */}
      <LivePlayerArea
        selectedChannel={selectedChannel}
        isMenuOpen={isMenuOpen}
        showVinheta={showVinheta}
        onVinhetaEnd={handleVinhetaEnd}
      />

      {/* 2. LAYER: UI OVERLAYS (Z-Index 10+) */}

      {/* OSD (On Screen Display) - Info ao trocar canal */}
      {showZappingOSD && selectedChannel && (
        <ZappingOSD
          channel={selectedChannel}
          channelIndex={filteredChannels.findIndex(c => c.name === selectedChannel.name)}
          epgReady={epgReady}
        />
      )}

      {/* MAIN MENU (Sidebar + Channel List) */}
      <div
        className={`absolute inset-y-0 left-0 z-20 flex transition-transform duration-300 ease-out ${isMenuOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <Sidebar
          activeCategories={CATEGORIES}
          activeCategoryId={activeCategoryId}
          isSidebarExpanded={isSidebarExpanded}
          setIsSidebarExpanded={setIsSidebarExpanded}
          focusArea={focusArea}
          focusedCategoryIndex={focusedCategoryIndex}
          onSelectCategory={(id, idx) => {
            setActiveCategoryId(id);
            setFocusedCategoryIndex(idx);
            setFocusArea('channels');
            setFocusedChannelIndex(0);
            setIsSidebarExpanded(false);
          }}
          onBack={() => {
            if (onBack) onBack();
            else navigate('/');
          }}
        />

        <ChannelList
          filteredChannels={filteredChannels}
          activeCategoryName={CATEGORIES.find(c => c.id === activeCategoryId)?.name || 'Canais'}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          setShowChannelGuide={setShowChannelGuide}
          focusedIndex={focusArea === 'channels' ? focusedChannelIndex : -1}
          selectedChannel={selectedChannel}
          epgReady={epgReady}
          onSelectChannel={handleChannelSelect}
          setFocusedIndex={setFocusedChannelIndex}
          listRef={channelListRef}
        />
      </div>

      {/* EPG / INFO PANEL (Slide from right or Bottom?) */}
      {showChannelGuide && selectedChannel && (
        <div className="absolute inset-0 z-30 bg-black/80 backdrop-blur-xl flex items-center justify-center p-10 animate-in fade-in duration-300">
          <button
            onClick={() => setShowChannelGuide(false)}
            className="absolute top-8 right-8 p-3 rounded-full bg-white/10 hover:bg-white/20 transition-all text-white"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12" /></svg>
          </button>
          <EPGPanel
            selectedChannel={selectedChannel}
            epgReady={epgReady}
            setShowChannelGuide={setShowChannelGuide}
          />
        </div>
      )}

      {/* Erro ao carregar canais */}
      {channelsLoadError && channels.length === 0 && (
        <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-black/95 p-8">
          <p className="text-white/90 text-center text-lg mb-6">{channelsLoadError}</p>
          <button
            onClick={() => loadChannels()}
            className="px-8 py-3 rounded-xl bg-[#E50914] text-white font-bold hover:bg-[#ff0f1f] transition-colors"
          >
            Tentar novamente
          </button>
        </div>
      )}

      {/* Loading canais (só quando sem cache) */}
      {channelsLoading && channels.length === 0 && !channelsLoadError && (
        <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-black/80">
          <div className="w-12 h-12 border-4 border-[#E50914] border-t-transparent rounded-full animate-spin mb-4" />
          <p className="text-white/70 text-sm uppercase tracking-widest">Carregando canais...</p>
        </div>
      )}

      {/* Hint for Menu when closed */}
      {!isMenuOpen && !showChannelGuide && (
        <div className="absolute bottom-6 left-8 z-10 opacity-50 text-[10px] font-bold uppercase tracking-widest text-white/50 animate-pulse">
          Pressione ← para Menu
        </div>
      )}



    </div>
  );
};

export default LiveTV;
