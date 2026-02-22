import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSpatialNav } from '@/hooks/useSpatialNavigation';
import { channelsService, getCachedChannelsSync } from '@/services/channelsService';
import { initEPG } from '@/services/epgService';
import { playNavigateSound, playSelectSound, playBackSound } from '@/utils/soundEffects';
import { Channel } from '@/types';

// Components
import Sidebar from '@/src/pages/livetv/Sidebar';
import ChannelList from '@/src/pages/livetv/ChannelList';
import LivePlayerArea from '@/src/pages/livetv/LivePlayerArea';
import EPGPanel from '@/src/pages/livetv/EPGPanel';
import ZappingOSD from '@/src/pages/livetv/ZappingOSD';
import NumberInputOSD from '@/src/pages/livetv/NumberInputOSD';
import AdultPinModal, { isAdultChannel, isAdultUnlocked, setAdultUnlocked } from '@/src/pages/livetv/AdultPinModal';
import { CATEGORIES } from '@/src/pages/livetv/constants';

/** Canal padrão: Globo Vitória ES — nome contém globo + (vitoria|vitória) + es */
function findGloboVitoriaES(channels: Channel[]): Channel | null {
  const n = (s: string) => s.toLowerCase().normalize('NFD').replace(/\u0300/g, '');
  return channels.find(c => {
    const name = n(c.name);
    return name.includes('globo') && (name.includes('vitoria') || name.includes('vitória')) && name.includes('es');
  }) ?? null;
}

const LiveTV: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const navigate = useNavigate();
  // Disable global spatial nav e sinalizar para __dispatchTVKey__ enviar teclas ao window
  const { setEnabled } = useSpatialNav();
  useEffect(() => {
    setEnabled(false);
    (window as any).__livetvActive = true;
    return () => {
      setEnabled(true);
      (window as any).__livetvActive = false;
    };
  }, [setEnabled]);

  // --- STATE ---
  const [channels, setChannels] = useState<Channel[]>([]);
  const [activeCategoryId, setActiveCategoryId] = useState('all');
  const [isSidebarExpanded, setIsSidebarExpanded] = useState(true); // Expandido por padrão para navegação fácil
  const [selectedChannel, setSelectedChannel] = useState<Channel | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // UI States — menu aberto desde o início para exibir canais; vinheta desativada
  const [showVinheta, setShowVinheta] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(true); // Aberto desde o início para mostrar lista de canais
  const [showChannelGuide, setShowChannelGuide] = useState(false); // EPG Full View
  const [focusedEpgButtonIndex, setFocusedEpgButtonIndex] = useState(0); // 0 = Guia Completo, 1 = Qualidade, 2 = Fechar
  const [epgReady, setEpgReady] = useState(false);
  const [showZappingOSD, setShowZappingOSD] = useState(false);
  // Número digitado no controle remoto para troca direta de canal
  const [numberInput, setNumberInput] = useState('');
  const numberTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  // Adulto: PIN modal
  const [showAdultPin, setShowAdultPin] = useState(false);
  const [adultUnlocked, setAdultUnlockedState] = useState(isAdultUnlocked());

  // Focus Management
  const [focusArea, setFocusArea] = useState<'sidebar' | 'header' | 'channels'>('channels');
  const [focusedCategoryIndex, setFocusedCategoryIndex] = useState(0);
  const [focusedHeaderIndex, setFocusedHeaderIndex] = useState(0); // 0 = Guia, 1 = Busca
  const [focusedChannelIndex, setFocusedChannelIndex] = useState(0);

  // Refs
  const channelListRef = useRef<HTMLDivElement>(null);
  const epgCloseBtnRef = useRef<HTMLButtonElement>(null);
  const zappingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const menuAutoHideRef = useRef<NodeJS.Timeout | null>(null);
  const hasInitialFocusRef = useRef(false);
  const keyDebounceRef = useRef<{ key: string; ts: number }>({ key: '', ts: 0 });
  const KEY_DEBOUNCE_MS = 150;
  const MENU_AUTO_HIDE_MS = 5000;

  const startMenuAutoHide = useCallback(() => {
    if (menuAutoHideRef.current) clearTimeout(menuAutoHideRef.current);
    menuAutoHideRef.current = setTimeout(() => {
      setIsMenuOpen(false);
      menuAutoHideRef.current = null;
    }, MENU_AUTO_HIDE_MS);
  }, []);

  const resetMenuAutoHide = useCallback(() => {
    if (menuAutoHideRef.current) clearTimeout(menuAutoHideRef.current);
    menuAutoHideRef.current = null;
    if (isMenuOpen) startMenuAutoHide();
  }, [isMenuOpen, startMenuAutoHide]);

  const handleVinhetaEnd = useCallback(() => {
    setShowVinheta(false);
    setIsMenuOpen(true);
    startMenuAutoHide();
  }, [startMenuAutoHide]);

  // --- DATA LOADING ---
  // Hidratação síncrona do cache para exibir canal imediatamente
  useEffect(() => {
    const cached = getCachedChannelsSync();
    if (cached.length > 0) {
      setChannels(cached);
      const defaultCh = findGloboVitoriaES(cached) ?? cached[0];
      setSelectedChannel(defaultCh);
      if (defaultCh?.stream_url) localStorage.setItem('redx_last_stream_url', defaultCh.stream_url);
      return;
    }
    // Fallback: último canal/stream do localStorage para começar a reproduzir antes do load
    const lastName = localStorage.getItem('redx_last_channel');
    const lastStream = localStorage.getItem('redx_last_stream_url');
    if (lastName && lastStream) {
      const placeholder: Channel = {
        name: lastName,
        logo: '',
        category: 'Geral',
        stream_url: lastStream,
      };
      setSelectedChannel(placeholder);
    }
  }, []);

  useEffect(() => {
    const loadChannels = async () => {
      const all = await channelsService.loadChannels((fresh) => setChannels(fresh));
      if (all.length > 0) {
        setSelectedChannel(prev => {
          const globo = findGloboVitoriaES(all);
          const next = !prev ? (globo ?? all[0]) : (all.find(c => c.id === prev.id || c.name === prev.name) ?? globo ?? all[0]);
          if (next?.stream_url) localStorage.setItem('redx_last_stream_url', next.stream_url);
          return next;
        });
        const startEPG = () => {
          if ('requestIdleCallback' in window) {
            (window as any).requestIdleCallback(() => initEPG().then(() => setEpgReady(true)), { timeout: 2000 });
          } else {
            setTimeout(() => initEPG().then(() => setEpgReady(true)), 0);
          }
        };
        startEPG();
      }
    };
    loadChannels();
  }, []);

  // --- FILTERING ---
  const filteredChannels = useMemo(() => {
    let result = channels;

    // 0. Esconder canais adultos se não desbloqueado (exceto quando categoria adulto selecionada)
    if (!adultUnlocked && activeCategoryId !== 'adulto') {
      result = result.filter(ch => !isAdultChannel(ch.category || ''));
    }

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
  }, [channels, activeCategoryId, searchQuery, adultUnlocked]);

  // Adjust focus when list changes
  useEffect(() => {
    if (focusedChannelIndex >= filteredChannels.length && filteredChannels.length > 0) {
      setFocusedChannelIndex(filteredChannels.length - 1);
    }
  }, [filteredChannels.length]);

  // Scroll to focused channel
  useEffect(() => {
    if (isMenuOpen && focusArea === 'channels' && channelListRef.current && filteredChannels.length > 0) {
      const item = channelListRef.current.children[focusedChannelIndex] as HTMLElement;
      if (item) {
        item.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }
  }, [focusedChannelIndex, isMenuOpen, focusArea]);

  // EPG: focar botão fechar quando focusedEpgButtonIndex === 2
  useEffect(() => {
    if (showChannelGuide && focusedEpgButtonIndex === 2) epgCloseBtnRef.current?.focus();
  }, [showChannelGuide, focusedEpgButtonIndex]);

  // Focus trap: ao abrir menu, forçar foco no primeiro canal (D-pad / TV Box)
  useEffect(() => {
    if (!isMenuOpen) {
      hasInitialFocusRef.current = false;
      return;
    }
    if (filteredChannels.length === 0) return;
    const t = setTimeout(() => {
      setFocusArea('channels');
      setFocusedChannelIndex(0);
      hasInitialFocusRef.current = true;
    }, 100);
    return () => clearTimeout(t);
  }, [isMenuOpen, filteredChannels.length]);

  // --- HANDLERS ---

  const handleChannelSelect = useCallback((channel: Channel) => {
    if (selectedChannel?.name === channel.name) {
      // Mesmo canal: manter menu aberto (controle remoto — não fechar ao clicar)
      return;
    }

    setSelectedChannel(channel);
    localStorage.setItem('redx_last_channel', channel.name);
    if (channel.stream_url) localStorage.setItem('redx_last_stream_url', channel.stream_url);

    // Show OSD
    setShowZappingOSD(true);
    if (zappingTimeoutRef.current) clearTimeout(zappingTimeoutRef.current);
    zappingTimeoutRef.current = setTimeout(() => setShowZappingOSD(false), 5000);

    // Menu permanece aberto para navegação contínua; fechar com ← ou Back.
  }, [selectedChannel]);

  // Preload HLS removido — página de canais usa apenas HTML5 nativo (sem HLS.js/proxy)

  // Reset menu auto-hide em qualquer interação (teclado, mouse, toque)
  useEffect(() => {
    const onActivity = () => { if (isMenuOpen && !showVinheta) resetMenuAutoHide(); };
    window.addEventListener('keydown', onActivity);
    window.addEventListener('mousedown', onActivity);
    window.addEventListener('touchstart', onActivity);
    return () => {
      window.removeEventListener('keydown', onActivity);
      window.removeEventListener('mousedown', onActivity);
      window.removeEventListener('touchstart', onActivity);
    };
  }, [isMenuOpen, showVinheta, resetMenuAutoHide]);

  // --- NUMBER INPUT: trocar canal direto pelo número (controle remoto) ---
  const handleNumberInput = useCallback((digit: string) => {
    setNumberInput(prev => {
      const next = (prev + digit).slice(-3); // máx 3 dígitos (até 999 canais)
      // Limpar timeout anterior
      if (numberTimeoutRef.current) clearTimeout(numberTimeoutRef.current);
      // Após 1.5s sem digitar, tentar trocar para o canal
      numberTimeoutRef.current = setTimeout(() => {
        const num = parseInt(next, 10);
        if (num > 0 && num <= filteredChannels.length) {
          const targetChannel = filteredChannels[num - 1];
          if (targetChannel) {
            handleChannelSelect(targetChannel);
            setFocusedChannelIndex(num - 1);
          }
        }
        setNumberInput('');
        numberTimeoutRef.current = null;
      }, 1500);
      return next;
    });
  }, [filteredChannels, handleChannelSelect]);

  // Cleanup number timeout
  useEffect(() => {
    return () => {
      if (numberTimeoutRef.current) clearTimeout(numberTimeoutRef.current);
    };
  }, []);

  // --- KEYBOARD HANDLING (REMOTE CONTROL) — capture: true para interceptar antes dos filhos ---
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Número digitado: troca direta de canal (0-9)
      if (/^[0-9]$/.test(e.key)) {
        // Se input de busca está focado, deixar digitar normalmente
        const isSearchFocused = (document.activeElement as HTMLElement)?.getAttribute?.('data-livetv-search') === 'true';
        if (!isSearchFocused) {
          e.preventDefault();
          e.stopPropagation();
          handleNumberInput(e.key);
          return;
        }
      }

      // Debounce: evita key repeat do controle remoto (1 ação por toque)
      const now = Date.now();
      const k = e.key;
      if (k !== 'Backspace' && k !== 'Escape') {
        if (keyDebounceRef.current.key === k && now - keyDebounceRef.current.ts < KEY_DEBOUNCE_MS) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        keyDebounceRef.current = { key: k, ts: now };
      }

      // 1. Back/Escape
      if (e.key === 'Backspace' || e.key === 'Escape') {
        (window as any).__canExitApp = false; // TV Box: nunca fechar ao voltar
        e.preventDefault();
        e.stopPropagation();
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

      // 1b. Guia EPG aberto: navegação por controle remoto (setas entre botões; Enter ativa o focado)
      if (showChannelGuide) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          if (focusedEpgButtonIndex === 0) {
            setShowChannelGuide(false);
            playBackSound();
          } else {
            playNavigateSound();
            setFocusedEpgButtonIndex(prev => prev - 1);
          }
          return;
        }
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          playNavigateSound();
          setFocusedEpgButtonIndex(prev => Math.min(2, prev + 1));
          return;
        }
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          playSelectSound();
          if (focusedEpgButtonIndex === 2) {
            setShowChannelGuide(false);
            playBackSound();
          } else {
            const focusedBtn = document.querySelector(`[data-epg-button="${focusedEpgButtonIndex}"]`) as HTMLButtonElement;
            if (focusedBtn) focusedBtn.click();
          }
          return;
        }
        return;
      }

      // 2. Menu Closed (Fullscreen Zapping)
      if (!isMenuOpen) {
        if (e.key === 'ArrowUp' && filteredChannels.length > 0) { // Next Channel
          e.preventDefault();
          e.stopPropagation();
          playNavigateSound();
          const currentIdx = filteredChannels.findIndex(c => c.name === selectedChannel?.name);
          const nextIdx = (currentIdx + 1) % filteredChannels.length;
          handleChannelSelect(filteredChannels[nextIdx]);
        } else if (e.key === 'ArrowDown' && filteredChannels.length > 0) { // Prev Channel
          e.preventDefault();
          e.stopPropagation();
          playNavigateSound();
          const currentIdx = filteredChannels.findIndex(c => c.name === selectedChannel?.name);
          const prevIdx = (currentIdx - 1 + filteredChannels.length) % filteredChannels.length;
          handleChannelSelect(filteredChannels[prevIdx]);
        } else if (e.key === 'ArrowLeft' || e.key === 'Enter' || e.key === ' ') { // Open Menu (Space = OK em alguns controles)
          e.preventDefault();
          e.stopPropagation();
          playSelectSound();
          setIsMenuOpen(true);
          setFocusArea('channels');
        } else if (e.key === 'ArrowRight') { // Info / EPG
          e.preventDefault();
          e.stopPropagation();
          setShowChannelGuide(true);
          setFocusedEpgButtonIndex(0);
        }
        return;
      }

      // 3. Menu Open (Navigation)
      if (isMenuOpen) {
        // Se input de busca está focado, ArrowDown/Up movem para lista de canais
        const isSearchFocused = (document.activeElement as HTMLElement)?.getAttribute?.('data-livetv-search') === 'true';
        if (isSearchFocused) {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            e.stopPropagation();
            playNavigateSound();
            setFocusArea('channels');
            setFocusedChannelIndex(e.key === 'ArrowDown' ? 0 : Math.max(0, filteredChannels.length - 1));
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            e.stopPropagation();
            playNavigateSound();
            setFocusArea('header');
            setFocusedHeaderIndex(0);
          } else if (e.key === 'ArrowRight' && filteredChannels.length > 0) {
            e.preventDefault();
            e.stopPropagation();
            playNavigateSound();
            setFocusArea('channels');
            setFocusedChannelIndex(0);
          }
          return;
        }

        // Área header: Guia (0) e Busca (1)
        if (focusArea === 'header') {
          if (e.key === 'ArrowLeft') {
            e.preventDefault();
            e.stopPropagation();
            playNavigateSound();
            if (focusedHeaderIndex === 0) {
              setFocusArea('sidebar');
              setIsSidebarExpanded(true);
              setFocusedCategoryIndex(0);
            } else {
              setFocusedHeaderIndex(0);
            }
          } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            e.stopPropagation();
            playNavigateSound();
            setFocusedHeaderIndex(prev => (prev >= 1 ? 1 : prev + 1));
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            e.stopPropagation();
            playNavigateSound();
            setFocusArea('sidebar');
            setIsSidebarExpanded(true);
            setFocusedCategoryIndex(-1);
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            e.stopPropagation();
            playNavigateSound();
            setFocusArea('sidebar');
            setFocusedCategoryIndex(-1);
          } else if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            playSelectSound();
            if (focusedHeaderIndex === 0) {
              setShowChannelGuide(true);
            }
          }
          return;
        }

        if (e.key === 'ArrowUp') {
          e.preventDefault();
          e.stopPropagation();
          playNavigateSound();
          if (focusArea === 'sidebar') {
            if (focusedCategoryIndex === -1) {
              // No botão Voltar: ir para header
              setFocusArea('header');
              setFocusedHeaderIndex(0);
            } else if (focusedCategoryIndex === 0) {
              setFocusedCategoryIndex(-1); // Ir para botão Voltar
            } else {
              setFocusedCategoryIndex(prev => prev - 1);
            }
          } else if (focusArea === 'channels') {
            if (focusedChannelIndex === 0) {
              // Sair dos canais: ir para sidebar (gêneros) — não pular
              setFocusArea('sidebar');
              setIsSidebarExpanded(true);
              setFocusedCategoryIndex(CATEGORIES.length - 1);
            } else {
              setFocusedChannelIndex(prev => prev - 1);
            }
          }
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          e.stopPropagation();
          playNavigateSound();
          if (focusArea === 'sidebar') {
            if (focusedCategoryIndex >= CATEGORIES.length - 1) {
              // Sair do sidebar: ir para lista de canais
              setFocusArea('channels');
              setFocusedChannelIndex(0);
            } else {
              setFocusedCategoryIndex(prev => Math.min(CATEGORIES.length - 1, prev + 1));
            }
          } else if (focusArea === 'channels') {
            setFocusedChannelIndex(prev => Math.min(filteredChannels.length - 1, prev + 1));
          }
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          e.stopPropagation();
          playNavigateSound();
          if (focusArea === 'channels') {
            setFocusArea('sidebar');
            setIsSidebarExpanded(true);
          } else if (focusArea === 'sidebar') {
            setFocusArea('channels');
            setFocusedChannelIndex(0);
          }
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          e.stopPropagation();
          playNavigateSound();
          if (focusArea === 'sidebar') {
            setFocusArea('header');
            setFocusedHeaderIndex(0);
            setIsSidebarExpanded(false);
          } else if (focusArea === 'header') {
            setFocusedHeaderIndex(prev => (prev >= 1 ? 1 : prev + 1));
          } else if (focusArea === 'channels') {
            setFocusArea('header');
            setFocusedHeaderIndex(0);
          }
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          playSelectSound();
          if (focusArea === 'sidebar') {
            if (focusedCategoryIndex === -1) {
              if (onBack) onBack();
              else navigate('/');
              playBackSound();
              return;
            }
            const cat = CATEGORIES[focusedCategoryIndex];
            // Adulto: exigir PIN via teclado/controle remoto
            if (cat.id === 'adulto' && !adultUnlocked) {
              setShowAdultPin(true);
              return;
            }
            setActiveCategoryId(cat.id);
            setFocusArea('channels');
            setFocusedChannelIndex(0);
            setIsSidebarExpanded(false);
          } else if (focusArea === 'channels' && filteredChannels[focusedChannelIndex]) {
            handleChannelSelect(filteredChannels[focusedChannelIndex]);
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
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
    navigate,
    focusedHeaderIndex,
    focusedEpgButtonIndex,
    handleNumberInput,
    adultUnlocked,
    showAdultPin
  ]);

  // Sync category selection with focus when pressing Enter (handled in keydown, but Visual feedback needed)
  // Also sync visual focus style

  return (
    <div className="relative w-screen h-screen min-w-full min-h-screen bg-black overflow-hidden font-sans text-white">

      {/* 1. LAYER: VIDEO PLAYER (Always rendered, Z-Index 0) — carrega Globo Vitória ES durante vinheta */}
      <LivePlayerArea selectedChannel={selectedChannel} isMenuOpen={isMenuOpen} />

      {/* VINHETA: fullscreen responsiva — ao terminar, abre canal com menu */}
      {showVinheta && (
        <div className="absolute inset-0 z-50 w-full h-full flex items-center justify-center bg-black">
          <video
            className="w-full h-full object-contain"
            src="/vinheta.mp4"
            autoPlay
            muted
            playsInline
            onEnded={handleVinhetaEnd}
          />
        </div>
      )}

      {/* 2. LAYER: UI OVERLAYS (Z-Index 10+) */}

      {/* OSD (On Screen Display) - Info ao trocar canal */}
      {showZappingOSD && selectedChannel && (
        <ZappingOSD
          channel={selectedChannel}
          channelIndex={filteredChannels.findIndex(c => c.name === selectedChannel.name)}
          epgReady={epgReady}
        />
      )}

      {/* Number Input OSD — troca direta de canal pelo número (controle remoto) */}
      {numberInput && <NumberInputOSD digits={numberInput} />}

      {/* Adult PIN Modal */}
      {showAdultPin && (
        <AdultPinModal
          onSuccess={() => {
            setShowAdultPin(false);
            setAdultUnlockedState(true);
            setAdultUnlocked();
            setActiveCategoryId('adulto');
            setFocusArea('channels');
            setFocusedChannelIndex(0);
          }}
          onCancel={() => setShowAdultPin(false)}
        />
      )}

      {/* MAIN MENU(Sidebar + Channel List) */}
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
            // Adulto: exigir PIN antes de mostrar canais adultos
            if (id === 'adulto' && !adultUnlocked) {
              setShowAdultPin(true);
              return;
            }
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
          focusArea={focusArea}
          focusedHeaderIndex={focusedHeaderIndex}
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
            ref={epgCloseBtnRef}
            data-epg-button="2"
            onClick={() => setShowChannelGuide(false)}
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); setShowChannelGuide(false); playBackSound(); } }}
            className={`absolute top-8 right-8 p-3 rounded-full transition-all text-white focus:outline-none focus:ring-2 focus:ring-white/35 ${focusedEpgButtonIndex === 2 ? 'bg-white/20' : 'bg-white/10 hover:bg-white/20'}`}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12" /></svg>
          </button>
          <EPGPanel
            selectedChannel={selectedChannel}
            epgReady={epgReady}
            setShowChannelGuide={setShowChannelGuide}
            focusedButtonIndex={focusedEpgButtonIndex}
          />
        </div>
      )}

      {/* Hint for Menu when closed */}
      {!isMenuOpen && !showChannelGuide && (
        <div className="absolute bottom-6 left-8 z-10 opacity-50 text-[10px] font-bold uppercase tracking-widest text-white/50 animate-pulse">
          Pressione ← para Menu
        </div>
      )}

      <style>{`
        .hide-scrollbar::-webkit-scrollbar { display: none; }
        .hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        .glass-effect {
          background: rgba(20, 20, 20, 0.6);
          backdrop-filter: blur(40px);
          -webkit-backdrop-filter: blur(40px);
        }
      `}</style>
    </div>
  );
};

export default LiveTV;
