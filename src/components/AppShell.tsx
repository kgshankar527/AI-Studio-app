import type { ReactNode } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  ClipboardCheck,
  FileText,
  LayoutDashboard,
  Lock,
  LogOut,
  Moon,
  Settings,
  Share2,
  Sun,
  User,
} from 'lucide-react';
import type { Language, ScreenId, ThemeMode, UserProfile } from '../types';
import { I18N } from '../lib/i18n';

interface AppShellProps {
  activeScreen: ScreenId;
  title: string;
  subtitle?: string;
  showBack?: boolean;
  onNavigate: (screen: ScreenId) => void;
  profile: UserProfile;
  pinEnabled: boolean;
  lang: Language;
  onToggleLang: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenShare: () => void;
  children: ReactNode;
}

export function AppShell({
  activeScreen,
  title,
  subtitle,
  showBack = false,
  onNavigate,
  profile,
  pinEnabled,
  lang,
  onToggleLang,
  theme,
  onToggleTheme,
  onOpenShare,
  children,
}: AppShellProps) {
  const t = I18N[lang];

  const primaryNav: Array<{ id: ScreenId; label: string; shortLabel: string; icon: typeof LayoutDashboard }> = [
    { id: 'dashboard', label: t.navDashboard, shortLabel: t.navDashboard, icon: LayoutDashboard },
    { id: 'card', label: t.navCard, shortLabel: t.navCardShort, icon: ClipboardCheck },
    { id: 'pdf', label: t.pdfTitle, shortLabel: t.navPdfShort, icon: FileText },
    { id: 'profile', label: t.navProfile, shortLabel: t.navProfile, icon: User },
    { id: 'settings', label: t.navSettings, shortLabel: t.navSettings, icon: Settings },
  ];

  const mobileBottomNav: Array<{ id: ScreenId | 'share'; label: string; icon: typeof LayoutDashboard }> =
    activeScreen === 'dashboard'
      ? [
          { id: 'dashboard', label: t.navDashboard, icon: LayoutDashboard },
          { id: 'card', label: t.navCardShort, icon: ClipboardCheck },
          { id: 'pdf', label: t.navPdfShort, icon: FileText },
          { id: 'share', label: t.navShareShort, icon: Share2 },
        ]
      : [
          { id: 'dashboard', label: t.navDashboard, icon: LayoutDashboard },
          { id: 'card', label: t.navCardShort, icon: ClipboardCheck },
          { id: 'pdf', label: t.navPdfShort, icon: FileText },
          { id: 'settings', label: t.navSettings, icon: Settings },
        ];

  return (
    <div className="min-h-screen flex bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
      {/* Desktop Persistent Sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-r border-light-outline-variant dark:border-dark-outline-variant">
        {/* Brand Block */}
        <div className="p-5 bg-light-primary dark:bg-dark-surface-container-high text-light-on-primary dark:text-dark-on-surface border-b border-light-outline-variant/40 dark:border-dark-outline-variant">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="flex items-center gap-3 text-left w-full"
          >
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container shrink-0">
              <BadgeCheck className="w-5 h-5" />
            </span>
            <span className="min-w-0">
              <span className="block font-title text-base font-bold truncate whitespace-nowrap">
                {t.appName}
              </span>
              <span className="block font-body text-xs opacity-90 truncate">
                {profile.companyName}
              </span>
            </span>
          </button>
        </div>

        {/* Worker Identity */}
        <div className="px-5 py-4 border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center gap-3">
          {profile.photoDataUrl ? (
            <img
              src={profile.photoDataUrl}
              alt={profile.workerName}
              className="w-10 h-10 rounded-full object-cover border border-light-outline-variant dark:border-dark-outline-variant shrink-0"
            />
          ) : (
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary font-headline text-sm font-bold shrink-0">
              {profile.workerName.slice(0, 2).toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <p className="font-label text-sm font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
              {profile.workerName}
            </p>
            <p className="font-mono text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums truncate">
              ID: {profile.workerId} · {pinEnabled ? t.pinActive : t.pinOff}
            </p>
          </div>
        </div>

        {/* Main Navigation */}
        <nav aria-label="Sidebar Navigation" className="flex-1 p-3 flex flex-col gap-1 overflow-y-auto">
          {primaryNav.map((item) => {
            const Icon = item.icon;
            const active = activeScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-3 min-h-[42px] px-3 rounded-lg text-sm font-semibold whitespace-nowrap text-left transition-colors ${
                  active
                    ? 'bg-light-primary-container/12 dark:bg-dark-primary/15 text-light-primary dark:text-dark-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}

          <div className="my-2 border-t border-light-outline-variant dark:border-dark-outline-variant" />

          <button
            type="button"
            onClick={onOpenShare}
            className="flex items-center gap-3 min-h-[42px] px-3 rounded-lg text-sm font-semibold whitespace-nowrap text-left text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high hover:text-light-on-surface dark:hover:text-dark-on-surface"
          >
            <Share2 className="w-[18px] h-[18px] shrink-0" />
            <span className="truncate">{t.navShare}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('pin')}
            className="flex items-center gap-3 min-h-[42px] px-3 rounded-lg text-sm font-semibold whitespace-nowrap text-left text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high hover:text-light-on-surface dark:hover:text-dark-on-surface"
          >
            <Lock className="w-[18px] h-[18px] shrink-0" />
            <span className="truncate">{t.navLock}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('auth')}
            className="flex items-center gap-3 min-h-[42px] px-3 rounded-lg text-sm font-semibold whitespace-nowrap text-left text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high hover:text-light-on-surface dark:hover:text-dark-on-surface"
          >
            <LogOut className="w-[18px] h-[18px] shrink-0" />
            <span className="truncate">{t.navAccount}</span>
          </button>
        </nav>

        {/* Utility Toggles */}
        <div className="p-3 border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleLang}
            aria-label="Switch language"
            className="flex-1 inline-flex items-center justify-center min-h-[40px] px-3 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-xs font-semibold whitespace-nowrap hover:border-light-primary dark:hover:border-dark-primary"
          >
            {lang === 'en' ? 'EN / हिं' : 'हिं / EN'}
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary shrink-0"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Stitch-Faithful Header */}
        <header className="no-print lg:hidden sticky top-0 z-30 bg-light-primary dark:bg-dark-surface-container-high text-light-on-primary dark:text-dark-on-surface px-4 py-3 border-b border-light-outline-variant/40 dark:border-dark-outline-variant">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              {showBack ? (
                <button
                  type="button"
                  onClick={() => onNavigate('dashboard')}
                  aria-label="Back to Dashboard"
                  className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-light-primary-container dark:bg-dark-surface-container text-light-on-primary-container dark:text-dark-on-surface shrink-0"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
              ) : (
                <span className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container shrink-0">
                  <BadgeCheck className="w-5 h-5" />
                </span>
              )}
              <div className="min-w-0">
                <h1 className="font-title text-base font-bold leading-tight truncate">{title}</h1>
                {subtitle && (
                  <p className="font-body text-xs opacity-90 truncate">{subtitle}</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {activeScreen === 'dashboard' && (
                <button
                  type="button"
                  onClick={onToggleLang}
                  aria-label="Switch language"
                  className="inline-flex items-center justify-center min-h-[40px] px-2.5 rounded-lg bg-light-primary-container dark:bg-dark-surface-container text-light-on-primary-container dark:text-dark-on-surface font-label text-xs font-semibold border border-white/20 dark:border-dark-outline-variant whitespace-nowrap"
                >
                  EN / हिं
                </button>
              )}
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-light-primary-container dark:bg-dark-surface-container text-light-on-primary-container dark:text-dark-on-surface border border-white/20 dark:border-dark-outline-variant shrink-0"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {activeScreen === 'dashboard' && (
            <div className="mt-3 pt-2.5 border-t border-white/20 dark:border-dark-outline-variant flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-label text-xs font-semibold truncate">{profile.workerName}</p>
                <p className="font-mono text-xs opacity-90 tabular-nums">ID: {profile.workerId}</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('pin')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-present-container text-on-present-container font-label text-xs font-semibold shrink-0"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{pinEnabled ? t.pinActive : t.pinOff}</span>
              </button>
            </div>
          )}
        </header>

        {/* Desktop Minimal Top Bar */}
        <header className="no-print hidden lg:flex items-center justify-between gap-6 px-8 py-4 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-b border-light-outline-variant dark:border-dark-outline-variant">
          <div className="min-w-0">
            <h1 className="font-headline text-xl font-bold text-light-on-surface dark:text-dark-on-surface truncate">
              {title}
            </h1>
            {subtitle && (
              <p className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {subtitle}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('pin')}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-xs font-semibold whitespace-nowrap hover:border-light-primary dark:hover:border-dark-primary"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{pinEnabled ? t.pinActive : t.pinOff}</span>
            </button>
          </div>
        </header>

        {/* Main Scrollable Content */}
        <main className="flex-1 w-full max-w-5xl mx-auto px-4 lg:px-8 py-5 lg:py-7 pb-24 lg:pb-10">
          {children}
        </main>

        {/* Mobile Bottom Navigation Bar */}
        <nav
          aria-label="Primary Navigation"
          className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-light-surface-container-lowest dark:bg-dark-surface-container border-t border-light-outline-variant dark:border-dark-outline-variant px-2 py-1.5"
        >
          <div className="grid grid-cols-4 gap-1 max-w-md mx-auto">
            {mobileBottomNav.map((item) => {
              const Icon = item.icon;
              const isActive = item.id !== 'share' && activeScreen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => (item.id === 'share' ? onOpenShare() : onNavigate(item.id))}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex flex-col items-center justify-center min-h-[46px] rounded-lg gap-0.5 ${
                    isActive
                      ? 'text-light-primary dark:text-dark-primary font-semibold'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  <Icon className="w-5 h-5" strokeWidth={isActive ? 2.4 : 2} />
                  <span className="font-label text-[11px] leading-tight whitespace-nowrap">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
