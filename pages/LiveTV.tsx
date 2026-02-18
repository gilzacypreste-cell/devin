import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSpatialNav } from '@/hooks/useSpatialNavigation';
import { channelsService } from '@/services/channelsService';
import { initEPG } from '@/services/epgService';
import { getBufferPreloadManager } from '@/services/bufferPreloadService';
import { playNavigateSound, playSelectSound, playBackSound } from '@/utils/soundEffects';
import { Channel } from '@/types';

// Components
import Sidebar from '@/src/pages/livetv/Sidebar';
import ChannelList from '@/src/pages/livetv/ChannelList';
import LivePlayerArea from '@/src/pages/livetv/LivePlayerArea';
import EPGPanel from '@/src/pages/livetv/EPGPanel';
import ZappingOSD from '@/src/pages/livetv/ZappingOSD';
import { CATEGORIES } from '@/src/pages/livetv/constants';

const LiveTV: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const navigate = useNavigate();
  // Disable global spatial nav to prevent conflict with our own key handler
  const { setEnabled } = useSpatialNav();
  useEffect(() => {
    setEnabled(false);
    return () => setEnabled(true);
  }, [setEnabled]);

  // --- STATE ---
  const [channels, setChannels] = useState<Channel[]>([]);
  const [activeCategoryId, setActiveCategoryId] = useState('all');
  const [isSidebarExpanded, setIsSidebarExpanded] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState<Channel | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // UI States
  const [isMenuOpen, setIsMenuOpen] = useState(true); // Start with menu open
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
  const preloadManager = getBufferPreloadManager();

  // --- DATA LOADING ---
  useEffect(() => {
    const loadChannels = async () => {
      const all = await channelsService.loadChannels();
      setChannels(all);

      // Select first channel if none selected
      if (all.length > 0 && !selectedChannel) {
        // Try to recover last channel from history or default to first
        const lastChannelId = localStorage.getItem('redx_last_channel');
        const found = all.find(c => c.name === lastChannelId) || all[0];

        // Don't auto-play yet, just set it as "selected" for UI
        setSelectedChannel(found);

        // Start EPG
        initEPG().then(() => setEpgReady(true));
      }
    };
    loadChannels();
  }, []); // Run once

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
      const item = channelListRef.current.children[focusedChannelIndex] as HTMLElement;
      if (item) {
        item.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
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

  // Preload Buffer Logic (Optimized)
  useEffect(() => {
    if (selectedChannel?.stream_url) {
      // If native player (TV Box), maybe preloading isn't needed as much if using ExoPlayer?
      // But we can preload next channel in list?
      // Use bufferPreloadService to preload current channel buffering if using HTML5 player
      // or next channel.
      // For now, let's preload the *next* channel in the list to trigger fast zapping
      const idx = filteredChannels.findIndex(c => c.name === selectedChannel.name);
      if (idx !== -1) {
        const nextCh = filteredChannels[(idx + 1) % filteredChannels.length];
        if (nextCh?.stream_url && !nextCh.stream_url.includes('youtube')) {
          preloadManager.preloadInitialSegments(nextCh.stream_url, nextCh.name);
        }
      }
    }
    return () => preloadManager.cancelAll();
  }, [selectedChannel, filteredChannels, preloadManager]);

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
      <LivePlayerArea selectedChannel={selectedChannel} isMenuOpen={isMenuOpen} />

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
