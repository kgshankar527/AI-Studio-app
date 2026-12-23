import { useState } from 'react';
import {
  BarChart3,
  CalendarCheck,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  CloudCheck,
  Eye,
  EyeOff,
  FileText,
  FolderDown,
  RefreshCw,
  Settings,
  Share2,
  User,
  Wallet,
} from 'lucide-react';
import type { CalcSettings, Language, MonthSummary, ScreenId } from '../types';
import { getMonthName, I18N } from '../lib/i18n';
import { formatINR } from '../lib/calculations';

interface DashboardScreenProps {
  year: number;
  monthIndex: number;
  summary: MonthSummary;
  calcSettings: CalcSettings;
  hideSalaryDefault: boolean;
  lastSync: string;
  lastBackup: string;
  syncBusy: boolean;
  driveBusy: boolean;
  driveConnected: boolean;
  lang: Language;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onNavigate: (screen: ScreenId) => void;
  onSyncNow: () => void;
  onBackupNow: () => void;
  onOpenShare: () => void;
}

export function DashboardScreen({
  year,
  monthIndex,
  summary,
  calcSettings,
  hideSalaryDefault,
  lastSync,
  lastBackup,
  syncBusy,
  driveBusy,
  driveConnected,
  lang,
  onPrevMonth,
  onNextMonth,
  onNavigate,
  onSyncNow,
  onBackupNow,
  onOpenShare,
}: DashboardScreenProps) {
  const [showSalary, setShowSalary] = useState(!hideSalaryDefault);
  const t = I18N[lang];

  const quickActions = [
    { label: t.navCard, icon: ClipboardCheck, accent: true, onClick: () => onNavigate('card') },
    { label: t.navReports, icon: BarChart3, accent: false, onClick: () => onNavigate('pdf') },
    { label: t.navPdf, icon: FileText, accent: false, onClick: () => onNavigate('pdf') },
    { label: lang === 'hi' ? 'क्लाउड सिंक' : 'Cloud Sync', icon: RefreshCw, accent: false, onClick: onSyncNow },
    { label: lang === 'hi' ? 'ड्राइव बैकअप' : 'Drive Backup', icon: FolderDown, accent: false, onClick: onBackupNow },
    { label: t.navProfile, icon: User, accent: false, onClick: () => onNavigate('profile') },
    { label: t.navSettings, icon: Settings, accent: false, onClick: () => onNavigate('settings') },
    { label: t.navShare, icon: Share2, accent: false, onClick: onOpenShare },
  ];

  return (
    <div className="flex flex-col gap-5">
      {/* Month Selector Bar */}
      <section
        aria-label={t.selectedMonth}
        className="flex items-center justify-between gap-3 p-2.5 sm:p-3 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
      >
        <button
          type="button"
          onClick={onPrevMonth}
          aria-label="Previous month"
          className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary shrink-0"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <div className="text-center min-w-0">
          <p className="font-label text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {t.selectedMonth}
          </p>
          <h2 className="font-headline text-lg sm:text-xl font-bold text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {getMonthName(monthIndex, lang)} {year}
          </h2>
        </div>

        <button
          type="button"
          onClick={onNextMonth}
          aria-label="Next month"
          className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary shrink-0"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </section>

      {/* Monthly Overview KPI Grid */}
      <section aria-label={t.monthlyOverview} className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-headline text-base sm:text-lg font-bold text-light-on-surface dark:text-dark-on-surface">
            {t.monthlyOverview}
          </h2>
          <button
            type="button"
            onClick={() => setShowSalary((prev) => !prev)}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-primary dark:text-dark-primary font-label text-xs font-semibold whitespace-nowrap shrink-0 hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high"
          >
            {showSalary ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            <span>{showSalary ? t.hideSalary : t.showSalary}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 items-stretch">
          <article className="flex flex-col justify-between p-4 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
            <div className="flex items-center justify-between gap-2 mb-2">
              <h3 className="font-label text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t.totalPresent}
              </h3>
              <span className="inline-flex items-center justify-center min-w-[26px] h-6 px-2 rounded bg-present-container text-on-present-container font-label text-xs font-bold">
                P
              </span>
            </div>
            <p className="font-headline text-3xl font-bold text-present tabular-nums">
              {summary.present}
            </p>
          </article>

          <article className="flex flex-col justify-between p-4 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
            <div className="flex items-center justify-between gap-2 mb-2">
              <h3 className="font-label text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t.totalAbsent}
              </h3>
              <span className="inline-flex items-center justify-center min-w-[26px] h-6 px-2 rounded bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-label text-xs font-bold">
                A
              </span>
            </div>
            <p className="font-headline text-3xl font-bold text-light-error dark:text-dark-error tabular-nums">
              {summary.absent}
            </p>
          </article>

          <article className="flex flex-col justify-between p-4 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
            <div className="flex items-center justify-between gap-2 mb-2">
              <h3 className="font-label text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t.halfDays}
              </h3>
              <span className="inline-flex items-center justify-center min-w-[26px] h-6 px-2 rounded bg-half-day-container text-on-half-day-container font-label text-xs font-bold">
                ½
              </span>
            </div>
            <p className="font-headline text-3xl font-bold text-half-day tabular-nums">
              {summary.halfDays}
            </p>
          </article>

          <article className="flex flex-col justify-between p-4 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
            <div className="flex items-center justify-between gap-2 mb-2">
              <h3 className="font-label text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t.totalAttendance}
              </h3>
              <CalendarCheck className="w-[18px] h-[18px] text-light-primary dark:text-dark-primary shrink-0" />
            </div>
            <p className="font-headline text-3xl font-bold text-light-primary dark:text-dark-primary tabular-nums">
              {summary.paidDays.toFixed(1)}
            </p>
          </article>

          <article className="col-span-2 lg:col-span-2 flex items-center justify-between gap-4 p-4 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
            <div className="min-w-0">
              <h3 className="font-label text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t.totalHours}
              </h3>
              <p className="font-headline text-2xl font-bold text-light-on-surface dark:text-dark-on-surface tabular-nums mt-1">
                {summary.totalHours.toFixed(1)} hrs
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('card')}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-sm font-semibold whitespace-nowrap shrink-0 hover:opacity-95"
            >
              <CalendarPlus className="w-[18px] h-[18px]" />
              <span>{t.openCard}</span>
            </button>
          </article>

          {showSalary && (
            <article className="col-span-2 lg:col-span-2 flex flex-col justify-between p-4 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-primary dark:border-dark-primary">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <h3 className="font-label text-xs font-semibold text-light-primary dark:text-dark-primary">
                  {t.netSalary}
                </h3>
                <Wallet className="w-[18px] h-[18px] text-light-primary dark:text-dark-primary shrink-0" />
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <p className="font-headline text-3xl font-bold text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {formatINR(Math.max(0, summary.netSalary))}
                </p>
                <span className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums whitespace-nowrap">
                  {t.rateLabel}: {formatINR(calcSettings.dayRate)}/{t.perDay}
                </span>
              </div>
            </article>
          )}
        </div>
      </section>

      {/* Firebase Cloud Sync & Google Drive Backup Cards */}
      <section aria-label="Sync and Backup Status" className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <article className="flex flex-col justify-between gap-3 p-4 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="font-title text-base font-semibold text-light-on-surface dark:text-dark-on-surface">
                {lang === 'hi' ? 'फायरबेस क्लाउड सिंक' : 'Firebase Cloud Sync'}
              </h3>
              <p className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5 tabular-nums">
                {t.lastSynced}: {lastSync}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-present-container text-on-present-container font-label text-xs font-semibold shrink-0">
              <CloudCheck className="w-3.5 h-3.5" />
              <span>{syncBusy ? 'Syncing...' : t.syncedBadge}</span>
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant">
            <span className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {t.offlineReady}
            </span>
            <button
              type="button"
              disabled={syncBusy}
              onClick={onSyncNow}
              className="inline-flex items-center justify-center min-h-[40px] px-4 rounded-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-xs font-semibold whitespace-nowrap shrink-0 hover:opacity-95 disabled:opacity-60"
            >
              {syncBusy ? 'Syncing...' : t.syncNow}
            </button>
          </div>
        </article>

        <article className="flex flex-col justify-between gap-3 p-4 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="font-title text-base font-semibold text-light-on-surface dark:text-dark-on-surface">
                {lang === 'hi' ? 'गूगल ड्राइव बैकअप' : 'Google Drive Backup'}
              </h3>
              <p className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5 tabular-nums">
                {t.lastBackup}: {lastBackup}
              </p>
            </div>
            <span className="font-label text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
              {driveConnected ? 'Connected' : 'Reconnect'}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant">
            <span className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
              Self Attendance Pro Auto Backup.json
            </span>
            <button
              type="button"
              disabled={driveBusy}
              onClick={onBackupNow}
              className="inline-flex items-center justify-center min-h-[40px] px-4 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary font-label text-xs font-semibold whitespace-nowrap shrink-0 hover:border-light-primary dark:hover:border-dark-primary disabled:opacity-60"
            >
              {driveBusy ? 'Backing up...' : driveConnected ? t.backupNow : 'Connect & Backup'}
            </button>
          </div>
        </article>
      </section>

      {/* 8 Quick Navigation Destinations */}
      <section aria-label={t.quickActions} className="flex flex-col gap-3">
        <h2 className="font-headline text-base sm:text-lg font-bold text-light-on-surface dark:text-dark-on-surface">
          {t.quickActions}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-stretch">
          {quickActions.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                onClick={item.onClick}
                className="flex items-center gap-3 p-3.5 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high hover:border-light-primary/60 dark:hover:border-dark-primary/60 text-left min-h-[60px]"
              >
                <span
                  className={`inline-flex items-center justify-center w-9 h-9 rounded-lg shrink-0 ${
                    item.accent
                      ? 'bg-light-primary-container text-light-on-primary-container'
                      : 'bg-light-surface-container-high dark:bg-dark-surface-container-highest text-light-primary dark:text-dark-primary'
                  }`}
                >
                  <Icon className="w-[18px] h-[18px]" />
                </span>
                <span className="font-label text-sm font-semibold text-light-on-surface dark:text-dark-on-surface leading-snug">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
