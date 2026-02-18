import React, { useState, useRef, useEffect } from 'react';
import { GlassPanel } from '../components/GlassPanel';
import { playNavigateSound, playSelectSound, playBackSound } from '../utils/soundEffects';
import { useSpatialNav } from '../hooks/useSpatialNavigation';
import {
  getUserSettings,
  getUserSubscription,
  getAllPlans,
  getPaymentMethods,
  getUserDevices,
  addDevice as apiAddDevice,
  removeDevice as apiRemoveDevice,
  getUserProfiles,
  UserSettings,
  Plan,
  Subscription,
  PaymentMethod,
  Device,
  UserProfileDB
} from '../services/supabaseService';

// Tabs
import { OverviewTab } from '../src/pages/settings/tabs/OverviewTab';
import { SubscriptionTab } from '../src/pages/settings/tabs/SubscriptionTab';
import { SecurityTab } from '../src/pages/settings/tabs/SecurityTab';
import { DevicesTab } from '../src/pages/settings/tabs/DevicesTab';
import { ProfilesTab } from '../src/pages/settings/tabs/ProfilesTab';

// SubViews
import { PaymentMethodSubView } from '../src/pages/settings/subviews/PaymentMethodSubView';
import { CheckoutSubView } from '../src/pages/settings/subviews/CheckoutSubView';
import { PlansSubView } from '../src/pages/settings/subviews/PlansSubView';
import { RedeemCodeSubView } from '../src/pages/settings/subviews/RedeemCodeSubView';
import { ParentalControlSubView } from '../src/pages/settings/subviews/ParentalControlSubView';
import { AddProfileSubView } from '../src/pages/settings/subviews/AddProfileSubView';
import { ChangePasswordSubView, TwoFactorSubView, PasskeysSubView, SignOutAllSubView } from '../src/pages/settings/subviews/SecuritySubViews';
import { PlanSuccessSubView } from '../src/pages/settings/subviews/PlanSuccessSubView';

const Settings: React.FC<{ onBack: () => void; initialTab?: string; initialSubView?: string }> = ({ onBack, initialTab, initialSubView }) => {
  // Disable App-wide SpatialNav — Settings has own D-Pad handler logic for sidebar
  const { setEnabled } = useSpatialNav();
  useEffect(() => {
    setEnabled(false);
    return () => setEnabled(true);
  }, [setEnabled]);

  const [activeTab, setActiveTab] = useState(initialTab || 'profiles');
  const [currentSubView, setCurrentSubView] = useState<string | null>(initialSubView || null);

  // Apply initialTab/initialSubView when mounting
  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
    if (initialSubView) setCurrentSubView(initialSubView);
  }, [initialTab, initialSubView]);

  // Data States
  const [userSettings, setUserSettings] = useState<UserSettings | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [profiles, setProfiles] = useState<UserProfileDB[]>([]);

  // UI States (Shared across some views or needed for initial load)
  const [currentPlanId, setCurrentPlanId] = useState('premium');
  const [pendingPlanId, setPendingPlanId] = useState<string | null>(null);

  // Payment states (Shared logic requested to be refactored, but kept here if multiple views needed it. 
  // However, we moved editing state to subview. We keep these as defaults/display)
  const [cardNumber, setCardNumber] = useState('•••• •••• •••• 4412');
  const [cardHolder, setCardHolder] = useState('FABRICIO SILVA');
  const [cardExpiry, setCardExpiry] = useState('12/28');

  // Fallback data if DB is empty/unreachable
  const DEFAULT_PLANS = [
    { id: 'basic', name: 'Basic', price: 'R$ 25,90', quality: 'HD (720p)', screens: '1 tela', features: ['Downloads limitados', 'Com anúncios leves', 'Som Estéreo'], color: 'bg-zinc-600', deviceLimit: 1 },
    { id: 'standard', name: 'Standard', price: 'R$ 44,90', quality: 'Full HD (1080p)', screens: '2 telas', features: ['Downloads ilimitados', 'Sem anúncios', 'Som Surround 5.1'], color: 'bg-blue-600', deviceLimit: 2 },
    { id: 'premium', name: 'Premium Spatial', price: 'R$ 59,90', quality: 'Spatial 4K + Vision', screens: '4 telas', features: ['4 telas simultâneas', 'Downloads ilimitados', 'Sem anúncios', 'Spatial Audio Experience'], color: 'bg-red-600', deviceLimit: 3 },
  ];

  // Load Data
  useEffect(() => {
    const loadData = async () => {
      const userId = 'user_123'; // Mock User ID
      try {
        const [p, sub, methods, devs, profs, settings] = await Promise.all([
          getAllPlans(),
          getUserSubscription(userId),
          getPaymentMethods(userId),
          getUserDevices(userId),
          getUserProfiles(userId),
          getUserSettings(userId)
        ]);

        setPlans(p.length > 0 ? p : DEFAULT_PLANS as any);
        setSubscription(sub);
        setPaymentMethods(methods);
        setDevices(devs.length > 0 ? devs : [
          { id: '1', name: 'Apple Vision Pro', type: 'Spatial Computer', icon: 'M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z', last_active: new Date().toISOString(), is_current_session: true }
        ]);
        setProfiles(profs.length > 0 ? profs : [
          { id: '1', name: 'FABRICIO', avatar_color: 'bg-blue-600', is_kids: false },
          { id: '2', name: 'Infantil', avatar_color: 'bg-green-600', is_kids: true }
        ]);
        setUserSettings(settings || {
          id: '1', user_id: userId, email: 'fabricio@red-x.com', name: 'Fabricio Silva', two_factor_enabled: true
        });

        if (sub?.plan_id) setCurrentPlanId(sub.plan_id);

      } catch (err) {
        console.error("Error loading settings:", err);
        setPlans(DEFAULT_PLANS as any);
        // Set other defaults if needed
        setUserSettings({ id: '1', user_id: userId, email: 'fabricio@red-x.com', name: 'Fabricio Silva', two_factor_enabled: true });
        setProfiles([
          { id: '1', name: 'FABRICIO', avatar_color: 'bg-blue-600', is_kids: false },
          { id: '2', name: 'Infantil', avatar_color: 'bg-green-600', is_kids: true }
        ]);
        setDevices([
          { id: '1', name: 'Apple Vision Pro', type: 'Spatial Computer', icon: 'M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z', last_active: new Date().toISOString(), is_current_session: true }
        ]);
      }
    };
    loadData();
  }, []);

  const currentPlan = (plans.find(p => p.id === currentPlanId) || plans[2] || DEFAULT_PLANS[2]) as any;
  const pendingPlan = (plans.find(p => p.id === pendingPlanId) || null) as any;

  const handleRemoveDevice = async (id: string) => {
    setDevices(prev => prev.filter(d => d.id !== id));
    await apiRemoveDevice(id);
  };

  const handleAddDevice = async () => {
    if (devices.length >= currentPlan.deviceLimit) {
      alert(`Limite de aparelhos atingido para o plano ${currentPlan.name}. Por favor, remova um dispositivo ou faça upgrade do plano.`);
      return;
    }
    const pool = [
      { name: 'Apple TV 4K', type: 'Set-top Box', icon: 'M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z' },
      { name: 'PlayStation 5', type: 'Console', icon: 'M21 12a9 9 0 11-18 0 9 9 0 0118 0z' },
      { name: 'iPad Pro M4', type: 'Tablet', icon: 'M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z' },
      { name: 'MacBook Air', type: 'Laptop', icon: 'M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z' }
    ];
    const random = pool[Math.floor(Math.random() * pool.length)];
    const newDevice = await apiAddDevice({
      user_id: 'user_123',
      name: random.name,
      type: random.type,
      icon: random.icon,
      is_current_session: false
    });
    if (newDevice) setDevices(prev => [...prev, newDevice]);
  };

  const menuItems = [
    { id: 'overview', label: 'Visão geral', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
    { id: 'subscription', label: 'Assinatura', icon: 'M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z' },
    { id: 'security', label: 'Segurança', icon: 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z' },
    { id: 'devices', label: 'Aparelhos', icon: 'M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z' },
    { id: 'profiles', label: 'Perfis', icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z' },
  ];

  const handleTabChange = (id: string) => {
    playSelectSound();
    setActiveTab(id);
    setCurrentSubView(null);
  };

  // --- D-Pad Navigation for Settings Sidebar ---
  const sidebarRef = useRef<HTMLElement>(null);
  const [focusedMenuIdx, setFocusedMenuIdx] = useState(-1);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      // Handle standard back behavior
      if (e.key === 'Escape' || e.key === 'Backspace') {
        e.preventDefault();
        e.stopPropagation();
        playBackSound();
        if (currentSubView) {
          setCurrentSubView(null);
        } else {
          onBack();
        }
        return;
      }

      // Sidebar navigation only active when no subView
      if (!currentSubView) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          const next = Math.min(focusedMenuIdx + 1, menuItems.length - 1);
          if (next !== focusedMenuIdx) {
            playNavigateSound();
            setFocusedMenuIdx(next);
            sidebarRef.current?.querySelectorAll<HTMLButtonElement>('[data-settings-nav]')?.[next]?.focus();
          }
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          const prev = Math.max(focusedMenuIdx - 1, 0);
          if (prev !== focusedMenuIdx) {
            playNavigateSound();
            setFocusedMenuIdx(prev);
            sidebarRef.current?.querySelectorAll<HTMLButtonElement>('[data-settings-nav]')?.[prev]?.focus();
          }
        } else if (e.key === 'Enter' && focusedMenuIdx >= 0) {
          e.preventDefault();
          handleTabChange(menuItems[focusedMenuIdx].id);
        }
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [currentSubView, focusedMenuIdx, menuItems, onBack]);

  const renderContent = () => {
    if (currentSubView) {
      switch (currentSubView) {
        case 'payment-method':
          return <PaymentMethodSubView
            setCurrentSubView={setCurrentSubView}
            cardNumber={cardNumber} setCardNumber={setCardNumber}
            cardHolder={cardHolder} setCardHolder={setCardHolder}
            cardExpiry={cardExpiry} setCardExpiry={setCardExpiry}
          />;
        case 'checkout':
          return <CheckoutSubView
            userSettings={userSettings}
            pendingPlan={pendingPlan}
            pendingPlanId={pendingPlanId || 'premium'}
            cardNumber={cardNumber}
            setCurrentSubView={setCurrentSubView}
            setCurrentPlanId={setCurrentPlanId}
          />;
        case 'change-plan':
          return <PlansSubView
            plans={plans}
            currentPlanId={currentPlanId}
            setPendingPlanId={setPendingPlanId}
            setCurrentSubView={setCurrentSubView}
          />;
        case 'redeem-code':
          return <RedeemCodeSubView setCurrentSubView={setCurrentSubView} />;
        case 'plan-success':
          return <PlanSuccessSubView currentPlan={currentPlan} setCurrentSubView={setCurrentSubView} setActiveTab={setActiveTab} />;
        case 'parental-control':
          return <ParentalControlSubView setCurrentSubView={setCurrentSubView} />;
        case 'add-profile':
          return <AddProfileSubView setCurrentSubView={setCurrentSubView} setProfiles={setProfiles} />;
        case 'change-password':
          return <ChangePasswordSubView setCurrentSubView={setCurrentSubView} />;
        case 'two-factor':
          return <TwoFactorSubView setCurrentSubView={setCurrentSubView} userSettings={userSettings} />;
        case 'passkeys':
          return <PasskeysSubView setCurrentSubView={setCurrentSubView} />;
        case 'sign-out-all':
          return <SignOutAllSubView setCurrentSubView={setCurrentSubView} userSettings={userSettings} />;
        default:
          return null;
      }
    }

    switch (activeTab) {
      case 'overview':
        return <OverviewTab userSettings={userSettings} currentPlanId={currentPlanId} currentPlan={currentPlan} devices={devices} cardNumber={cardNumber} />;
      case 'subscription':
        return <SubscriptionTab currentPlan={currentPlan} currentPlanId={currentPlanId} setCurrentSubView={setCurrentSubView} cardNumber={cardNumber} cardExpiry={cardExpiry} />;
      case 'security':
        return <SecurityTab userSettings={userSettings} setCurrentSubView={setCurrentSubView} />;
      case 'devices':
        return <DevicesTab devices={devices} currentPlan={currentPlan} handleAddDevice={handleAddDevice} handleRemoveDevice={handleRemoveDevice} />;
      case 'profiles':
      default:
        return <ProfilesTab profiles={profiles} setCurrentSubView={setCurrentSubView} prepareAddProfile={() => setCurrentSubView('add-profile')} />;
    }
  };

  return (
    <div className="relative min-h-screen z-50 animate-in fade-in slide-in-from-bottom-5 duration-700 responsive-container pt-24 md:pt-40 pb-20 flex justify-center items-start">
      <div className="flex flex-col lg:flex-row gap-12 md:gap-20 items-start origin-top-center" style={{ transform: 'scale(0.6)' }}>
        <aside className="lg:w-[320px] w-full" ref={sidebarRef}>
          <GlassPanel className="p-6! rounded-[3rem]! lg:sticky lg:top-40 border border-white/10 shadow-3xl">
            <button
              onClick={() => { playBackSound(); onBack(); }}
              tabIndex={0}
              className="w-full flex items-center gap-5 px-6 py-5 rounded-4xl hover:bg-white/10 transition-all mb-10 group bg-white/5 border border-white/5 outline-none focus:ring-2 focus:ring-[#E50914]"
            >
              <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center group-hover:bg-red-600 transition-colors shadow-lg">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
              </div>
              <span className="text-[11px] font-black uppercase tracking-[0.3em] text-white/40 group-hover:text-white">Voltar à RED X</span>
            </button>

            <nav className="space-y-3">
              {menuItems.map((item, idx) => (
                <button
                  key={item.id}
                  data-settings-nav
                  tabIndex={0}
                  onClick={() => handleTabChange(item.id)}
                  className={`w-full flex items-center gap-5 px-6 py-5 rounded-4xl transition-all outline-none focus:ring-2 focus:ring-[#E50914] ${activeTab === item.id ? 'bg-white/20 text-white shadow-[0_15px_30px_rgba(0,0,0,0.3)] border border-white/20' : 'text-white/30 hover:bg-white/5 hover:text-white/60'}`}
                >
                  <div className={`w-10 h-10 rounded-2xl flex items-center justify-center ${activeTab === item.id ? 'bg-red-600 text-white shadow-xl' : 'bg-white/5'}`}>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={item.icon} /></svg>
                  </div>
                  <span className="text-[11px] font-black uppercase tracking-[0.2em]">{item.label}</span>
                </button>
              ))}
            </nav>
          </GlassPanel>
        </aside>

        <main className="flex-1 w-full max-w-5xl">
          {renderContent()}
        </main>
      </div>
    </div>
  );
};

export default Settings;
