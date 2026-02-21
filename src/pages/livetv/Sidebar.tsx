import React, { memo, useEffect, useRef } from 'react';
import { ChevronRight } from 'lucide-react';

interface SidebarItemProps {
    icon: React.ReactNode;
    label: string;
    active?: boolean;
    expanded?: boolean;
    focused?: boolean;
    onClick?: () => void;
}

export const SidebarItem: React.FC<SidebarItemProps> = memo(({ icon, label, active, expanded, focused, onClick }) => {
    const btnRef = useRef<HTMLButtonElement>(null);
    useEffect(() => {
        if (focused) btnRef.current?.focus();
    }, [focused]);

    return (
        <button
            ref={btnRef}
            onClick={onClick}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); onClick?.(); } }}
            tabIndex={0}
            className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg mx-1 transition-all duration-300 group relative outline-none focus:ring-2 focus:ring-white/35
      ${active || focused ? 'bg-[#E50914]/[0.15] text-white backdrop-blur-xl border border-[#E50914]/[0.3] shadow-[0_4px_20px_rgba(229,9,20,0.15)]' : 'text-[#C0C0C0]/60 hover:text-[#C0C0C0] hover:bg-white/[0.04] border border-transparent focus:text-[#C0C0C0] focus:bg-white/[0.04]'}`}
        >
            <div className="shrink-0 [&>svg]:w-4 [&>svg]:h-4 text-[#C0C0C0]">{icon}</div>
            <span className={`text-[9px] font-black uppercase tracking-[0.15em] transition-all duration-500 whitespace-nowrap
      ${expanded ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-10 pointer-events-none'}`}>
                {label}
            </span>
            {active && !expanded && (
                <div className="absolute left-0 w-[3px] h-5 bg-[#E50914] rounded-r-full shadow-[0_0_10px_rgba(229,9,20,0.4)]" />
            )}
        </button>
    );
});

interface SidebarProps {
    activeCategories: any[];
    activeCategoryId: string;
    isSidebarExpanded: boolean;
    focusArea: 'sidebar' | 'channels' | 'header';
    focusedCategoryIndex: number; // -1 = Voltar, 0..N = categorias
    setIsSidebarExpanded: (v: boolean) => void;
    onSelectCategory: (id: string, idx: number) => void;
    onBack: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({
    activeCategories,
    activeCategoryId,
    isSidebarExpanded,
    focusArea,
    focusedCategoryIndex,
    setIsSidebarExpanded,
    onSelectCategory,
    onBack
}) => {
    const backBtnRef = useRef<HTMLButtonElement>(null);
    const isBackFocused = focusArea === 'sidebar' && focusedCategoryIndex === -1;
    useEffect(() => {
        if (isBackFocused) backBtnRef.current?.focus();
    }, [isBackFocused]);

    return (
        <aside
            className={`h-full bg-linear-to-b from-white/[0.04] to-white/[0.01] backdrop-blur-2xl border-r border-white/[0.08] flex flex-col py-4 transition-all duration-500 ease-in-out shadow-[4px_0_30px_rgba(0,0,0,0.3)]
      ${isSidebarExpanded ? 'w-[200px]' : 'w-[60px]'}`}
            onMouseEnter={() => setIsSidebarExpanded(true)}
            onMouseLeave={() => { if (focusArea !== 'sidebar') setIsSidebarExpanded(false); }}
        >
            <div className={`flex items-center px-4 mb-4 gap-3 ${!isSidebarExpanded && 'justify-center'}`}>
                <button
                    ref={backBtnRef}
                    onClick={onBack}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); onBack(); }
                    }}
                    tabIndex={0}
                    className={`p-2 rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-white/35 ${isBackFocused ? 'bg-white/20' : 'bg-white/10 hover:bg-white/20'}`}
                    title="Voltar"
                >
                    <ChevronRight size={16} className="text-white rotate-180" />
                </button>
                {isSidebarExpanded && (
                    <img src="/logored.png" alt="Redflix" className="h-6 w-auto object-contain drop-shadow-md" />
                )}
            </div>

            <div className="flex-1 overflow-y-auto hide-scrollbar space-y-0.5 px-1">
                {activeCategories.map((cat, idx) => (
                    <SidebarItem
                        key={cat.id}
                        icon={cat.icon}
                        label={cat.name}
                        active={activeCategoryId === cat.id}
                        focused={focusArea === 'sidebar' && focusedCategoryIndex === idx}
                        expanded={isSidebarExpanded}
                        onClick={() => onSelectCategory(cat.id, idx)}
                    />
                ))}
            </div>
        </aside>
    );
};

export default memo(Sidebar);
