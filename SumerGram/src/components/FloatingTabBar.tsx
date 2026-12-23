import React from 'react';
import { MessageCircle, Settings, UserCircle2, Users } from 'lucide-react';
import type { MainTab } from '../types/sumergram';

interface FloatingTabBarProps {
  activeTab: MainTab;
  unreadTotal: number;
  onChangeTab: (tab: MainTab) => void;
}

export const FloatingTabBar: React.FC<FloatingTabBarProps> = ({
  activeTab,
  unreadTotal,
  onChangeTab,
}) => {
  const tabs: { id: MainTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    {
      id: 'chats',
      label: 'المحادثات',
      icon: <MessageCircle className="h-[22px] w-[22px]" />,
      badge: unreadTotal > 0 ? unreadTotal : undefined,
    },
    { id: 'contacts', label: 'جهات الاتصال', icon: <Users className="h-[22px] w-[22px]" /> },
    { id: 'settings', label: 'الإعدادات', icon: <Settings className="h-[22px] w-[22px]" /> },
    { id: 'profile', label: 'الملف الشخصي', icon: <UserCircle2 className="h-[22px] w-[22px]" /> },
  ];

  return (
    <div className="pointer-events-none absolute right-0 bottom-0 left-0 z-30 flex justify-center px-3 pb-[max(0.6rem,env(safe-area-inset-bottom))]">
      <nav
        aria-label="التنقل الرئيسي"
        className="sg-glass-strong sg-no-select pointer-events-auto grid w-full max-w-[380px] grid-cols-4 items-center rounded-full px-1.5 py-1.5 shadow-2xl shadow-black/20 dark:shadow-black/55"
      >
        {tabs.map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onChangeTab(t.id)}
              className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-full transition-all duration-150 active:scale-95 ${
                active
                  ? 'bg-[var(--sg-accent-soft)] text-[var(--sg-accent)]'
                  : 'text-slate-600 hover:text-slate-900 dark:text-[#8E9FAD] dark:hover:text-white'
              }`}
            >
              <span className="relative">
                {t.icon}
                {t.badge !== undefined && (
                  <span className="sg-tabular absolute -top-1.5 -left-2.5 flex min-w-[18px] items-center justify-center rounded-full bg-[var(--sg-accent)] px-1 py-0.5 text-[10px] font-bold leading-none text-white shadow-sm">
                    {t.badge > 99 ? '99+' : t.badge}
                  </span>
                )}
              </span>
              <span className="text-[10px] font-semibold whitespace-nowrap">{t.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
