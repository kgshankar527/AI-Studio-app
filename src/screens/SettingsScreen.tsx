import { useState, type ChangeEvent } from 'react';
import { Lock } from 'lucide-react';
import type { AppSecuritySettings, CalcSettings, Language, ScreenId } from '../types';
import { I18N } from '../lib/i18n';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface SettingsScreenProps {
  security: AppSecuritySettings;
  calcSettings: CalcSettings;
  driveConnected: boolean;
  driveBusy: boolean;
  lang: Language;
  onUpdateSecurity: (next: AppSecuritySettings) => void;
  onUpdateCalcSettings: (next: CalcSettings) => void;
  onDriveBackup: () => void;
  onDriveRestore: () => void;
  onExportLocalJson: () => void;
  onRestoreJson: (jsonText: string) => void;
  onResetCurrentMonth: () => void;
  onClearOldCache: () => void;
  onResetAllData: () => void;
  onLogout: () => void;
  onNavigate: (screen: ScreenId) => void;
}

type ConfirmKind = 'month' | 'cache' | 'all' | 'driveBackup' | 'driveRestore' | null;

export function SettingsScreen({
  security,
  calcSettings,
  driveConnected,
  driveBusy,
  lang,
  onUpdateSecurity,
  onUpdateCalcSettings,
  onDriveBackup,
  onDriveRestore,
  onExportLocalJson,
  onRestoreJson,
  onResetCurrentMonth,
  onClearOldCache,
  onResetAllData,
  onLogout,
  onNavigate,
}: SettingsScreenProps) {
  const [newPin, setNewPin] = useState('');
  const [feedback, setFeedback] = useState('');
  const [feedbackTone, setFeedbackTone] = useState<'ok' | 'err'>('ok');
  const [confirmKind, setConfirmKind] = useState<ConfirmKind>(null);
  const t = I18N[lang];

  const notify = (msg: string, tone: 'ok' | 'err' = 'ok') => {
    setFeedback(msg);
    setFeedbackTone(tone);
  };

  const handleSavePin = () => {
    const cleaned = newPin.trim();
    if (!/^\d{4}$/.test(cleaned)) {
      notify('PIN must be exactly 4 digits.', 'err');
      return;
    }
    onUpdateSecurity({ ...security, pin: cleaned, pinEnabled: true });
    setNewPin('');
    notify('4-digit PIN updated and hashed in Firestore.', 'ok');
  };

  const handleRestoreFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        if (typeof reader.result !== 'string') throw new Error('Could not read file.');
        onRestoreJson(reader.result);
        notify('Backup JSON restored to local cache and cloud sync queue.', 'ok');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Invalid JSON backup file.', 'err');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirm = () => {
    if (confirmKind === 'month') {
      onResetCurrentMonth();
      notify('Current month attendance entries cleared from cloud and device.', 'ok');
    } else if (confirmKind === 'cache') {
      onClearOldCache();
      notify('Older cache removed; recent 3 months kept locally and all cloud data remains safe.', 'ok');
    } else if (confirmKind === 'all') {
      onResetAllData();
      notify('All cloud attendance records deleted. Profile preserved.', 'ok');
    } else if (confirmKind === 'driveBackup') {
      onDriveBackup();
    } else if (confirmKind === 'driveRestore') {
      onDriveRestore();
    }
    setConfirmKind(null);
  };

  const confirmConfig =
    confirmKind === 'month'
      ? {
          title: 'Reset current month?',
          description: 'All attendance entries for the currently selected month will be permanently deleted from Firestore and local cache.',
          confirmLabel: 'Reset Month',
          destructive: true,
        }
      : confirmKind === 'cache'
        ? {
            title: 'Clear older cache?',
            description: 'Months older than the most recent 3 months will be removed from local storage on this device. Your Firestore cloud records stay safe.',
            confirmLabel: 'Clear Cache',
            destructive: true,
          }
        : confirmKind === 'driveBackup'
          ? {
              title: 'Update Google Drive backup?',
              description: 'This will create or overwrite "Self Attendance Pro Auto Backup.json" in your Google Drive with your current profile, settings, and attendance months.',
              confirmLabel: 'Backup to Drive',
              destructive: false,
            }
          : confirmKind === 'driveRestore'
            ? {
                title: 'Restore from Google Drive?',
                description: 'This will import profile, settings, and attendance records from "Self Attendance Pro Auto Backup.json" in your Google Drive and sync them to your account.',
                confirmLabel: 'Restore Backup',
                destructive: false,
              }
            : {
                title: 'Reset ALL cloud attendance data?',
                description: 'This permanently deletes every saved monthly attendance card from Firestore and local storage. Your profile details remain safe.',
                confirmLabel: 'Delete All Records',
                destructive: true,
              };

  return (
    <div className="flex flex-col gap-5 max-w-2xl">
      {feedback && (
        <p
          role="status"
          className={`p-3 rounded-xl border font-body text-sm ${
            feedbackTone === 'ok'
              ? 'bg-present-container text-on-present-container border-present/30'
              : 'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container border-light-error/40'
          }`}
        >
          {feedback}
        </p>
      )}

      {/* App Lock & Security */}
      <section
        aria-label={t.appLockSecurity}
        className="p-5 sm:p-6 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-4"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-headline text-base font-bold text-light-on-surface dark:text-dark-on-surface">
            {t.appLockSecurity}
          </h2>
          <button
            type="button"
            onClick={() => {
              if (!security.pin) {
                notify('Set a 4-digit PIN below before locking the app.', 'err');
                return;
              }
              onNavigate('pin');
            }}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary font-label text-xs font-semibold whitespace-nowrap"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Lock Now</span>
          </button>
        </div>

        <label className="flex items-center justify-between gap-4 cursor-pointer">
          <div>
            <span className="font-label text-sm font-semibold block text-light-on-surface dark:text-dark-on-surface">
              {t.pinLockTitle}
            </span>
            <span className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {t.pinLockDesc}
            </span>
          </div>
          <input
            type="checkbox"
            checked={security.pinEnabled}
            onChange={(e) => {
              if (e.target.checked && !security.pin) {
                notify('Enter and save a 4-digit PIN below first.', 'err');
                return;
              }
              onUpdateSecurity({ ...security, pinEnabled: e.target.checked });
            }}
            className="w-5 h-5 rounded border-light-outline-variant text-light-primary focus:ring-light-primary shrink-0"
          />
        </label>

        <label className="flex items-center justify-between gap-4 cursor-pointer">
          <div>
            <span className="font-label text-sm font-semibold block text-light-on-surface dark:text-dark-on-surface">
              {t.bioLockTitle}
            </span>
            <span className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {t.bioLockDesc}
            </span>
          </div>
          <input
            type="checkbox"
            checked={security.bioEnabled}
            onChange={(e) => onUpdateSecurity({ ...security, bioEnabled: e.target.checked })}
            className="w-5 h-5 rounded border-light-outline-variant text-light-primary focus:ring-light-primary shrink-0"
          />
        </label>

        <div className="flex items-center gap-2 pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant">
          <input
            type="password"
            inputMode="numeric"
            maxLength={4}
            value={newPin}
            onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder="New 4-digit PIN"
            className="flex-1 min-h-[42px] px-3 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low font-mono text-sm tracking-widest text-light-on-surface dark:text-dark-on-surface"
          />
          <button
            type="button"
            onClick={handleSavePin}
            className="min-h-[42px] px-4 rounded-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-xs font-semibold whitespace-nowrap shrink-0 hover:opacity-95"
          >
            {t.changePin}
          </button>
        </div>
      </section>

      {/* Working Hours & Calculation Rules */}
      <section
        aria-label={t.salaryRules}
        className="p-5 sm:p-6 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-4"
      >
        <h2 className="font-headline text-base font-bold text-light-on-surface dark:text-dark-on-surface">
          {t.salaryRules}
        </h2>

        <label className="flex items-center justify-between gap-4">
          <span className="font-label text-sm font-semibold text-light-on-surface dark:text-dark-on-surface">
            {t.stdHoursLabel}
          </span>
          <input
            type="number"
            inputMode="decimal"
            min="1"
            max="24"
            value={calcSettings.stdHrs}
            onChange={(e) =>
              onUpdateCalcSettings({
                ...calcSettings,
                stdHrs: Math.max(1, parseFloat(e.target.value) || 9),
              })
            }
            className="w-24 min-h-[42px] px-3 text-right rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low font-mono text-sm tabular-nums text-light-on-surface dark:text-dark-on-surface"
          />
        </label>

        <label className="flex items-center justify-between gap-4 cursor-pointer">
          <span className="font-label text-sm font-semibold text-light-on-surface dark:text-dark-on-surface">
            {t.hideSalaryDefault}
          </span>
          <input
            type="checkbox"
            checked={security.hideSalaryByDefault}
            onChange={(e) =>
              onUpdateSecurity({ ...security, hideSalaryByDefault: e.target.checked })
            }
            className="w-5 h-5 rounded border-light-outline-variant text-light-primary focus:ring-light-primary shrink-0"
          />
        </label>
      </section>

      {/* Google Drive & Local JSON Backup */}
      <section
        aria-label="Backup and Restore"
        className="p-5 sm:p-6 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-3"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-headline text-base font-bold text-light-on-surface dark:text-dark-on-surface">
            Google Drive Backup
          </h2>
          <span className="font-label text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {driveConnected ? 'Drive Connected' : 'Sign in with Google for Drive'}
          </span>
        </div>
        <p className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
          File: Self Attendance Pro Auto Backup.json
        </p>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            disabled={driveBusy}
            onClick={() => setConfirmKind('driveBackup')}
            className="min-h-[44px] px-4 rounded-xl bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-xs sm:text-sm font-semibold hover:opacity-95 disabled:opacity-60"
          >
            {driveBusy ? 'Working...' : 'Backup to Drive'}
          </button>

          <button
            type="button"
            disabled={driveBusy}
            onClick={() => setConfirmKind('driveRestore')}
            className="min-h-[44px] px-4 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary font-label text-xs sm:text-sm font-semibold hover:border-light-primary dark:hover:border-dark-primary disabled:opacity-60"
          >
            Restore from Drive
          </button>

          <button
            type="button"
            onClick={() => {
              onExportLocalJson();
              notify('Local JSON backup file downloaded.', 'ok');
            }}
            className="min-h-[42px] px-4 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-xs font-semibold hover:bg-light-surface-container-low"
          >
            Download JSON
          </button>

          <label className="inline-flex items-center justify-center min-h-[42px] px-4 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-xs font-semibold cursor-pointer hover:bg-light-surface-container-low">
            <span>{t.restoreJson}</span>
            <input
              type="file"
              accept=".json,application/json"
              onChange={handleRestoreFile}
              className="sr-only"
            />
          </label>
        </div>
      </section>

      {/* Danger Zone */}
      <section
        aria-label={t.dangerZone}
        className="p-5 sm:p-6 rounded-xl bg-light-error-container/40 dark:bg-dark-error-container/20 border border-light-error/70 dark:border-dark-error/70 flex flex-col gap-2.5"
      >
        <h2 className="font-headline text-base font-bold text-light-error dark:text-dark-error mb-1">
          {t.dangerZone}
        </h2>

        <button
          type="button"
          onClick={() => setConfirmKind('month')}
          className="min-h-[44px] w-full px-4 rounded-xl border border-light-error dark:border-dark-error bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-error dark:text-dark-error font-label text-xs sm:text-sm font-semibold hover:bg-light-error-container/50 dark:hover:bg-dark-error-container/40"
        >
          {t.resetMonth}
        </button>

        <button
          type="button"
          onClick={() => setConfirmKind('cache')}
          className="min-h-[44px] w-full px-4 rounded-xl border border-light-error dark:border-dark-error bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-error dark:text-dark-error font-label text-xs sm:text-sm font-semibold hover:bg-light-error-container/50 dark:hover:bg-dark-error-container/40"
        >
          {t.clearCache}
        </button>

        <button
          type="button"
          onClick={() => setConfirmKind('all')}
          className="min-h-[44px] w-full px-4 rounded-xl bg-light-error dark:bg-dark-error text-light-on-error dark:text-dark-on-error font-label text-xs sm:text-sm font-semibold hover:opacity-95"
        >
          {t.resetAllData}
        </button>

        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center justify-center min-h-[44px] w-full px-4 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-xs sm:text-sm font-semibold mt-1 hover:bg-light-surface-container-low"
        >
          {t.logout}
        </button>
      </section>

      <ConfirmDialog
        open={confirmKind !== null}
        title={confirmConfig.title}
        description={confirmConfig.description}
        confirmLabel={confirmConfig.confirmLabel}
        destructive={confirmConfig.destructive}
        onConfirm={handleConfirm}
        onCancel={() => setConfirmKind(null)}
      />
    </div>
  );
}
