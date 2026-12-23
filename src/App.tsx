import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import type {
  AppSecuritySettings,
  AttendanceRow,
  CalcSettings,
  Language,
  MonthAttendanceMap,
  ScreenId,
  ThemeMode,
  UserProfile,
} from './types';
import { I18N } from './lib/i18n';
import { calculateMonthSummary } from './lib/calculations';
import {
  clearDriveAccessToken,
  getCachedDriveAccessToken,
  signInWithGoogleForDrive,
  signOutUser,
  subscribeToAuth,
  verifyFirestoreConnection,
} from './lib/firebase';
import {
  createUserDoc,
  DEFAULT_CLOUD_CALC,
  deleteAllMonthsFromCloud,
  deleteMonthFromCloud,
  EMPTY_PROFILE,
  fetchMonthFromCloud,
  fetchUserDoc,
  listUserMonthsFromCloud,
  saveMonthToCloud,
  updateCalcSettingsInCloud,
  updateDriveMetaInCloud,
  updateSecurityInCloud,
  updateUserProfileInCloud,
} from './lib/cloudStore';
import { downloadBackupFromDrive, uploadBackupToDrive } from './lib/drive';
import {
  buildBackupPayload,
  clearOldLocalCache,
  DEFAULT_MONTH,
  DEFAULT_YEAR,
  formatCurrentTimestamp,
  loadCalcSettings,
  loadLanguage,
  loadLastBackup,
  loadLastSync,
  loadMonthAttendance,
  loadProfile,
  loadSecuritySettings,
  loadTheme,
  parseBackupPayload,
  resetAllAttendanceData,
  resetMonthAttendance,
  saveCalcSettings,
  saveLanguage,
  saveLastBackup,
  saveLastSync,
  saveMonthAttendance,
  saveProfile,
  saveSecuritySettings,
  saveTheme,
  triggerBackupDownload,
} from './lib/storage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppShell } from './components/AppShell';
import { ShareModal } from './components/ShareModal';
import { DashboardScreen } from './screens/DashboardScreen';
import { AttendanceCardScreen } from './screens/AttendanceCardScreen';
import { PdfExportScreen } from './screens/PdfExportScreen';
import { ProfileSetupScreen } from './screens/ProfileSetupScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { PinLockScreen } from './screens/PinLockScreen';
import { AuthScreen } from './screens/AuthScreen';

function AppInner() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [driveToken, setDriveToken] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [screen, setScreen] = useState<ScreenId>('dashboard');

  const [year, setYear] = useState(DEFAULT_YEAR);
  const [monthIndex, setMonthIndex] = useState(DEFAULT_MONTH);
  const [lang, setLang] = useState<Language>(() => loadLanguage());
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());

  const [profile, setProfile] = useState<UserProfile>(EMPTY_PROFILE);
  const [calcSettings, setCalcSettings] = useState<CalcSettings>(DEFAULT_CLOUD_CALC);
  const [security, setSecurity] = useState<AppSecuritySettings>({
    pin: '',
    pinEnabled: false,
    bioEnabled: false,
    hideSalaryByDefault: true,
  });
  const [pinHash, setPinHash] = useState('');
  const [lastDriveFileId, setLastDriveFileId] = useState('');
  const [monthData, setMonthData] = useState<MonthAttendanceMap>({});

  const [lastSync, setLastSync] = useState('Not synced yet');
  const [lastBackup, setLastBackup] = useState('No backup yet');
  const [syncBusy, setSyncBusy] = useState(false);
  const [driveBusy, setDriveBusy] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [toast, setToast] = useState('');

  const saveMonthTimerRef = useRef<number | null>(null);
  const saveCalcTimerRef = useRef<number | null>(null);
  const uid = user?.uid || null;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? '' : cur));
    }, 3200);
  }, []);

  useEffect(() => {
    void verifyFirestoreConnection();
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  }, [theme]);

  const hydrateUserSession = useCallback(
    async (signedInUser: User, tokenFromLogin: string | null) => {
      const uId = signedInUser.uid;
      // Load local UID-scoped cache immediately for instant offline render
      const cachedProfile = loadProfile(uId);
      const cachedCalc = loadCalcSettings(uId);
      const cachedSec = loadSecuritySettings(uId);
      setProfile(cachedProfile);
      setCalcSettings(cachedCalc);
      setSecurity(cachedSec);
      setLastSync(loadLastSync(uId));
      setLastBackup(loadLastBackup(uId));
      setMonthData(loadMonthAttendance(year, monthIndex, uId));
      setDriveToken(tokenFromLogin ?? getCachedDriveAccessToken());

      try {
        let bundle = await fetchUserDoc(uId);
        if (!bundle && signedInUser.emailVerified) {
          bundle = await createUserDoc({
            uid: uId,
            email: signedInUser.email || '',
            workerName: signedInUser.displayName || '',
          });
        }
        if (bundle) {
          setProfile(bundle.profile);
          saveProfile(bundle.profile, uId);
          setCalcSettings(bundle.calcSettings);
          saveCalcSettings(bundle.calcSettings, uId);
          setPinHash(bundle.security.pinHash);
          setSecurity((prev) => {
            const merged = {
              pin: prev.pin,
              pinEnabled: bundle!.security.pinEnabled,
              bioEnabled: bundle!.security.bioEnabled,
              hideSalaryByDefault: bundle!.security.hideSalaryByDefault,
            };
            saveSecuritySettings(merged, uId);
            return merged;
          });
          setLastDriveFileId(bundle.lastDriveFileId);
          if (bundle.lastDriveBackupAt) {
            setLastBackup(bundle.lastDriveBackupAt);
            saveLastBackup(bundle.lastDriveBackupAt, uId);
          }
          if (bundle.security.pinEnabled && (bundle.security.pinHash || cachedSec.pin)) {
            setLocked(true);
          }
          if (!bundle.profile.companyName && !bundle.profile.workerName) {
            setScreen('profile');
          }
        }

        const cloudMonth = await fetchMonthFromCloud(uId, year, monthIndex);
        setMonthData(cloudMonth);
        saveMonthAttendance(year, monthIndex, cloudMonth, uId);
        const syncedLabel = formatCurrentTimestamp();
        setLastSync(syncedLabel);
        saveLastSync(syncedLabel, uId);
      } catch (err) {
        console.error('Initial cloud hydration error:', err);
        showToast('Working offline from device cache.');
      }
    },
    [monthIndex, showToast, year],
  );

  useEffect(() => {
    const unsubscribe = subscribeToAuth((signedInUser, cachedToken) => {
      if (!signedInUser) {
        setUser(null);
        setDriveToken(null);
        setLocked(false);
        setProfile(EMPTY_PROFILE);
        setMonthData({});
        setPinHash('');
        setIsCheckingAuth(false);
        return;
      }

      setUser(signedInUser);
      setDriveToken(cachedToken);
      if (signedInUser.emailVerified) {
        void hydrateUserSession(signedInUser, cachedToken).finally(() => {
          setIsCheckingAuth(false);
        });
      } else {
        setIsCheckingAuth(false);
      }
    });
    return unsubscribe;
    // Subscribe once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const summary = useMemo(
    () => calculateMonthSummary(year, monthIndex, monthData, calcSettings),
    [year, monthIndex, monthData, calcSettings],
  );

  const handleChangeMonthYear = async (nextYear: number, nextMonth: number) => {
    setYear(nextYear);
    setMonthIndex(nextMonth);
    if (!uid) return;
    setMonthData(loadMonthAttendance(nextYear, nextMonth, uid));
    try {
      const cloudMonth = await fetchMonthFromCloud(uid, nextYear, nextMonth);
      setMonthData(cloudMonth);
      saveMonthAttendance(nextYear, nextMonth, cloudMonth, uid);
    } catch {
      showToast('Showing cached data (offline).');
    }
  };

  const handlePrevMonth = () => {
    if (monthIndex === 0) void handleChangeMonthYear(year - 1, 11);
    else void handleChangeMonthYear(year, monthIndex - 1);
  };

  const handleNextMonth = () => {
    if (monthIndex === 11) void handleChangeMonthYear(year + 1, 0);
    else void handleChangeMonthYear(year, monthIndex + 1);
  };

  const handleUpdateRow = (day: number, nextRow: AttendanceRow) => {
    if (!uid) return;
    setMonthData((prev) => {
      const updated = { ...prev, [day]: nextRow };
      saveMonthAttendance(year, monthIndex, updated, uid);

      if (saveMonthTimerRef.current) window.clearTimeout(saveMonthTimerRef.current);
      saveMonthTimerRef.current = window.setTimeout(() => {
        setSyncBusy(true);
        void saveMonthToCloud(uid, year, monthIndex, updated, calcSettings)
          .then(() => {
            const label = formatCurrentTimestamp();
            setLastSync(label);
            saveLastSync(label, uid);
          })
          .catch(() => showToast('Saved locally. Will sync when online.'))
          .finally(() => setSyncBusy(false));
      }, 1100);

      return updated;
    });
  };

  const handleToggleTheme = () => {
    setTheme((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      saveTheme(next);
      return next;
    });
  };

  const handleToggleLang = () => {
    setLang((prev) => {
      const next: Language = prev === 'en' ? 'hi' : 'en';
      saveLanguage(next);
      return next;
    });
  };

  const handleSaveProfile = async (next: UserProfile) => {
    if (!uid || !user) return;
    setProfile(next);
    saveProfile(next, uid);
    setSyncBusy(true);
    try {
      await updateUserProfileInCloud(uid, user.email || '', next);
      const label = formatCurrentTimestamp();
      setLastSync(label);
      saveLastSync(label, uid);
      showToast('Profile synced to Firebase Cloud.');
    } catch {
      showToast('Profile saved locally. Retry sync when online.');
    } finally {
      setSyncBusy(false);
    }
  };

  const handleUpdateCalcSettings = (next: CalcSettings) => {
    if (!uid) return;
    setCalcSettings(next);
    saveCalcSettings(next, uid);

    if (saveCalcTimerRef.current) window.clearTimeout(saveCalcTimerRef.current);
    saveCalcTimerRef.current = window.setTimeout(() => {
      setSyncBusy(true);
      void updateCalcSettingsInCloud(uid, next)
        .then(() => {
          const label = formatCurrentTimestamp();
          setLastSync(label);
          saveLastSync(label, uid);
        })
        .catch(() => showToast('Salary rules saved locally.'))
        .finally(() => setSyncBusy(false));
    }, 1000);
  };

  const handleUpdateSecurity = async (next: AppSecuritySettings) => {
    if (!uid) return;
    setSecurity(next);
    saveSecuritySettings(next, uid);
    setSyncBusy(true);
    try {
      const newHash = await updateSecurityInCloud(uid, next);
      if (newHash) setPinHash(newHash);
      const label = formatCurrentTimestamp();
      setLastSync(label);
      saveLastSync(label, uid);
    } catch {
      showToast('Security settings saved locally.');
    } finally {
      setSyncBusy(false);
    }
  };

  const handleSyncNow = async () => {
    if (!uid || !user) return;
    setSyncBusy(true);
    try {
      await saveMonthToCloud(uid, year, monthIndex, monthData, calcSettings);
      await updateUserProfileInCloud(uid, user.email || '', profile);
      await updateCalcSettingsInCloud(uid, calcSettings);
      const refreshed = await fetchMonthFromCloud(uid, year, monthIndex);
      setMonthData(refreshed);
      saveMonthAttendance(year, monthIndex, refreshed, uid);
      const label = formatCurrentTimestamp();
      setLastSync(label);
      saveLastSync(label, uid);
      showToast('Firebase Cloud Sync complete.');
    } catch {
      showToast('Cloud sync failed. Check connection or retry.');
    } finally {
      setSyncBusy(false);
    }
  };

  const ensureDriveToken = async (): Promise<string | null> => {
    if (driveToken) return driveToken;
    const { user: signedIn, accessToken } = await signInWithGoogleForDrive();
    setUser(signedIn);
    setDriveToken(accessToken);
    return accessToken;
  };

  const handleDriveBackup = async () => {
    if (!uid || !user) return;
    setDriveBusy(true);
    try {
      const token = await ensureDriveToken();
      if (!token) {
        showToast('Could not obtain Google Drive permission.');
        return;
      }
      const cloudMonths = await listUserMonthsFromCloud(uid, 60);
      const payload = buildBackupPayload({
        uid,
        email: user.email || '',
        profile,
        calcSettings,
        security,
        attendanceMap: cloudMonths,
      });
      const { fileId } = await uploadBackupToDrive(token, payload, lastDriveFileId || null);
      const label = formatCurrentTimestamp();
      setLastDriveFileId(fileId);
      setLastBackup(label);
      saveLastBackup(label, uid);
      await updateDriveMetaInCloud(uid, label, fileId);
      showToast('Backed up to Google Drive successfully.');
    } catch (err) {
      const status = (err as Error & { status?: number })?.status;
      const raw = err instanceof Error ? err.message : '';
      if (status === 401) {
        clearDriveAccessToken();
        setDriveToken(null);
        showToast('Drive session expired. Tap Connect & Backup to sign in again.');
      } else if (status === 403 || raw.includes('access_denied')) {
        clearDriveAccessToken();
        setDriveToken(null);
        showToast(
          raw ||
            'Drive access denied (403). Add your email to Test users in Google Cloud Console.',
        );
      } else {
        showToast(raw || 'Google Drive backup failed.');
      }
    } finally {
      setDriveBusy(false);
    }
  };

  const applyRestoredPayload = async (payload: ReturnType<typeof parseBackupPayload>) => {
    if (!uid || !user) return;
    setProfile(payload.profile);
    saveProfile(payload.profile, uid);
    setCalcSettings(payload.calcSettings);
    saveCalcSettings(payload.calcSettings, uid);
    const mergedSec: AppSecuritySettings = {
      ...security,
      pinEnabled: payload.security.pinEnabled,
      bioEnabled: payload.security.bioEnabled,
      hideSalaryByDefault: payload.security.hideSalaryByDefault,
    };
    setSecurity(mergedSec);
    saveSecuritySettings(mergedSec, uid);

    await updateUserProfileInCloud(uid, user.email || '', payload.profile);
    await updateCalcSettingsInCloud(uid, payload.calcSettings);
    await updateSecurityInCloud(uid, mergedSec);

    let count = 0;
    for (const [key, map] of Object.entries(payload.attendance)) {
      const match = /^sap_att_(\d{4})_(\d{2})$/.exec(key);
      if (!match) continue;
      const y = Number(match[1]);
      const m = Number(match[2]) - 1;
      saveMonthAttendance(y, m, map, uid);
      await saveMonthToCloud(uid, y, m, map, payload.calcSettings);
      count += 1;
    }

    setMonthData(loadMonthAttendance(year, monthIndex, uid));
    const label = formatCurrentTimestamp();
    setLastSync(label);
    saveLastSync(label, uid);
    showToast(`Restored ${count} month record(s) to cloud.`);
  };

  const handleDriveRestore = async () => {
    if (!uid || !user) return;
    setDriveBusy(true);
    try {
      const token = await ensureDriveToken();
      if (!token) return;
      const { fileId, payload } = await downloadBackupFromDrive(token, lastDriveFileId || null);
      setLastDriveFileId(fileId);
      await applyRestoredPayload(parseBackupPayload(JSON.stringify(payload)));
    } catch (err) {
      const status = (err as Error & { status?: number })?.status;
      if (status === 401) {
        clearDriveAccessToken();
        setDriveToken(null);
      }
      showToast(err instanceof Error ? err.message : 'Google Drive restore failed.');
    } finally {
      setDriveBusy(false);
    }
  };

  const handleExportLocalJson = () => {
    if (!uid || !user) return;
    const payload = buildBackupPayload({
      uid,
      email: user.email || '',
      profile,
      calcSettings,
      security,
    });
    const label = triggerBackupDownload(payload);
    setLastBackup(label);
    saveLastBackup(label, uid);
  };

  const handleRestoreJson = (jsonText: string) => {
    void applyRestoredPayload(parseBackupPayload(jsonText)).catch((err) => {
      showToast(err instanceof Error ? err.message : 'Restore failed.');
    });
  };

  const handleResetCurrentMonth = async () => {
    if (!uid) return;
    resetMonthAttendance(year, monthIndex, uid);
    setMonthData({});
    try {
      await deleteMonthFromCloud(uid, year, monthIndex);
    } catch {
      showToast('Cleared locally; cloud deletion failed.');
    }
  };

  const handleClearOldCache = () => {
    if (!uid) return;
    const removed = clearOldLocalCache(year, monthIndex, uid);
    showToast(
      removed > 0
        ? `Cleared ${removed} older cached month(s).`
        : 'Local cache already within 3 months.',
    );
  };

  const handleResetAllData = async () => {
    if (!uid) return;
    resetAllAttendanceData(uid);
    setMonthData({});
    try {
      await deleteAllMonthsFromCloud(uid);
    } catch {
      showToast('Local data cleared; cloud deletion failed.');
    }
  };

  const handleLogout = async () => {
    try {
      await signOutUser();
      setUser(null);
      setDriveToken(null);
      setLocked(false);
      setScreen('dashboard');
      setAuthNotice(null);
    } catch {
      showToast('Failed to sign out. Please try again.');
    }
  };

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
        <Loader2 className="w-8 h-8 animate-spin text-light-primary dark:text-dark-primary" />
        <p className="font-body text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Checking account &amp; offline cache...
        </p>
      </div>
    );
  }

  if (!user || !user.emailVerified) {
    return (
      <AuthScreen
        pendingVerifyUser={user && !user.emailVerified ? user : null}
        authNotice={authNotice}
        onGoogleSuccess={(signedIn, token) => {
          setUser(signedIn);
          setDriveToken(token);
          setAuthNotice(null);
          void hydrateUserSession(signedIn, token);
        }}
        onEmailSuccess={(signedIn) => {
          setUser(signedIn);
          setAuthNotice(null);
          void hydrateUserSession(signedIn, null);
        }}
      />
    );
  }

  if (locked || screen === 'pin') {
    return (
      <PinLockScreen
        pinHash={pinHash}
        localPin={security.pin}
        bioEnabled={security.bioEnabled}
        onUnlock={() => {
          setLocked(false);
          setScreen('dashboard');
        }}
        onSwitchAccount={() => void handleLogout()}
        onNavigate={() => {
          setAuthNotice('Sign in again to reset your 4-digit app PIN.');
          void handleLogout();
        }}
      />
    );
  }

  const t = I18N[lang];
  const headerMeta: Record<Exclude<ScreenId, 'pin' | 'auth'>, { title: string; subtitle: string; showBack: boolean }> = {
    dashboard: {
      title: t.appName,
      subtitle: profile.companyName || user.email || 'Set up your company profile',
      showBack: false,
    },
    card: { title: t.attendanceCardTitle, subtitle: t.attendanceCardSubtitle, showBack: true },
    pdf: { title: t.pdfTitle, subtitle: t.pdfSubtitle, showBack: true },
    profile: { title: t.profileTitle, subtitle: t.profileSubtitle, showBack: true },
    settings: { title: t.settingsTitle, subtitle: t.settingsSubtitle, showBack: true },
  };

  const activeScreen: Exclude<ScreenId, 'pin' | 'auth'> =
    screen === 'auth' ? 'dashboard' : screen;
  const currentMeta = headerMeta[activeScreen];

  return (
    <>
      <AppShell
        activeScreen={activeScreen}
        title={currentMeta.title}
        subtitle={currentMeta.subtitle}
        showBack={currentMeta.showBack}
        onNavigate={(next) => {
          if (next === 'pin' && !security.pin && !pinHash) {
            showToast('Set a 4-digit PIN in Settings first.');
            setScreen('settings');
            return;
          }
          if (next === 'auth') {
            void handleLogout();
            return;
          }
          setScreen(next);
        }}
        profile={{
          ...profile,
          workerName: profile.workerName || user.displayName || user.email || 'Worker',
          workerId: profile.workerId || user.uid.slice(0, 8).toUpperCase(),
          companyName: profile.companyName || 'Complete Profile Setup',
        }}
        pinEnabled={security.pinEnabled}
        lang={lang}
        onToggleLang={handleToggleLang}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onOpenShare={() => setShareOpen(true)}
      >
        {screen === 'dashboard' && (
          <DashboardScreen
            year={year}
            monthIndex={monthIndex}
            summary={summary}
            calcSettings={calcSettings}
            hideSalaryDefault={security.hideSalaryByDefault}
            lastSync={lastSync}
            lastBackup={lastBackup}
            syncBusy={syncBusy}
            driveBusy={driveBusy}
            driveConnected={Boolean(driveToken)}
            lang={lang}
            onPrevMonth={handlePrevMonth}
            onNextMonth={handleNextMonth}
            onNavigate={setScreen}
            onSyncNow={() => void handleSyncNow()}
            onBackupNow={() => void handleDriveBackup()}
            onOpenShare={() => setShareOpen(true)}
          />
        )}

        {screen === 'card' && (
          <AttendanceCardScreen
            year={year}
            monthIndex={monthIndex}
            monthData={monthData}
            summary={summary}
            profile={{
              ...profile,
              companyName: profile.companyName || 'Company Name',
              companyAddress: profile.companyAddress || 'Add company address in Profile',
              workerName: profile.workerName || user.displayName || user.email || 'Worker',
              workerId: profile.workerId || user.uid.slice(0, 8).toUpperCase(),
            }}
            calcSettings={calcSettings}
            lang={lang}
            onChangeMonthYear={(y, m) => void handleChangeMonthYear(y, m)}
            onUpdateRow={handleUpdateRow}
          />
        )}

        {screen === 'pdf' && (
          <PdfExportScreen
            year={year}
            monthIndex={monthIndex}
            monthData={monthData}
            summary={summary}
            profile={{
              ...profile,
              companyName: profile.companyName || 'Company Name',
              companyAddress: profile.companyAddress || 'Add company address in Profile',
              workerName: profile.workerName || user.displayName || user.email || 'Worker',
              workerId: profile.workerId || user.uid.slice(0, 8).toUpperCase(),
            }}
            calcSettings={calcSettings}
            lang={lang}
            onChangeMonthYear={(y, m) => void handleChangeMonthYear(y, m)}
            onUpdateCalcSettings={handleUpdateCalcSettings}
          />
        )}

        {screen === 'profile' && (
          <ProfileSetupScreen
            profile={profile}
            lang={lang}
            onSaveProfile={(next) => void handleSaveProfile(next)}
          />
        )}

        {screen === 'settings' && (
          <SettingsScreen
            security={security}
            calcSettings={calcSettings}
            driveConnected={Boolean(driveToken)}
            driveBusy={driveBusy}
            lang={lang}
            onUpdateSecurity={(next) => void handleUpdateSecurity(next)}
            onUpdateCalcSettings={handleUpdateCalcSettings}
            onDriveBackup={() => void handleDriveBackup()}
            onDriveRestore={() => void handleDriveRestore()}
            onExportLocalJson={handleExportLocalJson}
            onRestoreJson={handleRestoreJson}
            onResetCurrentMonth={() => void handleResetCurrentMonth()}
            onClearOldCache={handleClearOldCache}
            onResetAllData={() => void handleResetAllData()}
            onLogout={() => void handleLogout()}
            onNavigate={setScreen}
          />
        )}
      </AppShell>

      <ShareModal open={shareOpen} lang={lang} onClose={() => setShareOpen(false)} />

      {toast && (
        <div
          role="status"
          className="no-print fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-40 px-4 py-2.5 rounded-xl bg-light-inverse-surface dark:bg-dark-inverse-surface text-light-inverse-on-surface dark:text-dark-inverse-on-surface font-body text-xs font-medium shadow-lg"
        >
          {toast}
        </div>
      )}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppInner />
    </ErrorBoundary>
  );
}
