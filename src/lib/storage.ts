import type {
  AppSecuritySettings,
  BackupPayload,
  CalcSettings,
  Language,
  MonthAttendanceMap,
  ThemeMode,
  UserProfile,
} from '../types';

export const DEFAULT_PROFILE: UserProfile = {
  companyName: '',
  companyAddress: '',
  workerName: '',
  workerId: '',
  workerAddress: '',
  mobile: '',
  photoDataUrl: '',
};

export const DEFAULT_CALC_SETTINGS: CalcSettings = {
  dayRate: 650,
  allTimeRate: 80,
  stdHrs: 9,
  mode: 'all',
};

export const DEFAULT_SECURITY_SETTINGS: AppSecuritySettings = {
  pin: '',
  pinEnabled: false,
  bioEnabled: false,
  hideSalaryByDefault: true,
};

export const DEFAULT_YEAR = new Date().getFullYear();
export const DEFAULT_MONTH = new Date().getMonth();

function scopePrefix(uid?: string | null): string {
  return uid ? `sap_u_${uid}_` : 'sap_guest_';
}

export function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function safeSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage quota exceeded or restricted iframe storage
  }
}

export function safeRemove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

export function monthStorageKey(year: number, monthIndex: number, uid?: string | null): string {
  return `${scopePrefix(uid)}att_${year}_${String(monthIndex + 1).padStart(2, '0')}`;
}

export function loadProfile(uid?: string | null): UserProfile {
  const raw = safeGet(`${scopePrefix(uid)}profile`);
  if (!raw) return DEFAULT_PROFILE;
  try {
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    return {
      companyName: parsed.companyName || '',
      companyAddress: parsed.companyAddress || '',
      workerName: parsed.workerName || '',
      workerId: parsed.workerId || '',
      workerAddress: parsed.workerAddress || '',
      mobile: parsed.mobile || '',
      photoDataUrl: parsed.photoDataUrl || '',
    };
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function saveProfile(profile: UserProfile, uid?: string | null): void {
  safeSet(`${scopePrefix(uid)}profile`, JSON.stringify(profile));
}

export function loadCalcSettings(uid?: string | null): CalcSettings {
  const raw = safeGet(`${scopePrefix(uid)}calc_settings`);
  if (!raw) return DEFAULT_CALC_SETTINGS;
  try {
    const parsed = JSON.parse(raw) as Partial<CalcSettings>;
    return {
      dayRate: Number.isFinite(Number(parsed.dayRate)) ? Number(parsed.dayRate) : DEFAULT_CALC_SETTINGS.dayRate,
      allTimeRate: Number.isFinite(Number(parsed.allTimeRate)) ? Number(parsed.allTimeRate) : DEFAULT_CALC_SETTINGS.allTimeRate,
      stdHrs: Number.isFinite(Number(parsed.stdHrs)) && Number(parsed.stdHrs) > 0 ? Number(parsed.stdHrs) : DEFAULT_CALC_SETTINGS.stdHrs,
      mode: parsed.mode === 'extra' ? 'extra' : 'all',
    };
  } catch {
    return DEFAULT_CALC_SETTINGS;
  }
}

export function saveCalcSettings(settings: CalcSettings, uid?: string | null): void {
  safeSet(`${scopePrefix(uid)}calc_settings`, JSON.stringify(settings));
}

export function loadSecuritySettings(uid?: string | null): AppSecuritySettings {
  const p = scopePrefix(uid);
  const storedPin = safeGet(`${p}pin`) || '';
  return {
    pin: /^\d{4}$/.test(storedPin) ? storedPin : '',
    pinEnabled: safeGet(`${p}pin_enabled`) === '1',
    bioEnabled: safeGet(`${p}bio_enabled`) === '1',
    hideSalaryByDefault: safeGet(`${p}hide_salary_default`) !== '0',
  };
}

export function saveSecuritySettings(settings: AppSecuritySettings, uid?: string | null): void {
  const p = scopePrefix(uid);
  if (/^\d{4}$/.test(settings.pin)) {
    safeSet(`${p}pin`, settings.pin);
  }
  safeSet(`${p}pin_enabled`, settings.pinEnabled ? '1' : '0');
  safeSet(`${p}bio_enabled`, settings.bioEnabled ? '1' : '0');
  safeSet(`${p}hide_salary_default`, settings.hideSalaryByDefault ? '1' : '0');
}

export function loadMonthAttendance(year: number, monthIndex: number, uid?: string | null): MonthAttendanceMap {
  const raw = safeGet(monthStorageKey(year, monthIndex, uid));
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as MonthAttendanceMap;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveMonthAttendance(
  year: number,
  monthIndex: number,
  data: MonthAttendanceMap,
  uid?: string | null,
): void {
  safeSet(monthStorageKey(year, monthIndex, uid), JSON.stringify(data));
}

export function resetMonthAttendance(year: number, monthIndex: number, uid?: string | null): void {
  safeRemove(monthStorageKey(year, monthIndex, uid));
}

export function listAllAttendanceKeys(uid?: string | null): string[] {
  const prefix = `${scopePrefix(uid)}att_`;
  const keys: string[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(prefix)) keys.push(k);
    }
  } catch {
    // Ignore storage enumeration failure
  }
  return keys.sort();
}

export function clearOldLocalCache(
  keepYear: number,
  keepMonthIndex: number,
  uid?: string | null,
): number {
  const keepSet = new Set<string>();
  let y = keepYear;
  let m = keepMonthIndex;
  for (let i = 0; i < 3; i++) {
    keepSet.add(monthStorageKey(y, m, uid));
    m -= 1;
    if (m < 0) {
      m = 11;
      y -= 1;
    }
  }

  let removed = 0;
  for (const key of listAllAttendanceKeys(uid)) {
    if (!keepSet.has(key)) {
      safeRemove(key);
      removed += 1;
    }
  }
  return removed;
}

export function resetAllAttendanceData(uid?: string | null): number {
  const keys = listAllAttendanceKeys(uid);
  keys.forEach((k) => safeRemove(k));
  return keys.length;
}

export function loadTheme(): ThemeMode {
  return safeGet('sap_theme') === 'dark' ? 'dark' : 'light';
}

export function saveTheme(mode: ThemeMode): void {
  safeSet('sap_theme', mode);
}

export function loadLanguage(): Language {
  return safeGet('sap_lang') === 'hi' ? 'hi' : 'en';
}

export function saveLanguage(lang: Language): void {
  safeSet('sap_lang', lang);
}

export function loadLastSync(uid?: string | null): string {
  return safeGet(`${scopePrefix(uid)}last_sync`) || 'Not synced yet';
}

export function saveLastSync(label: string, uid?: string | null): void {
  safeSet(`${scopePrefix(uid)}last_sync`, label);
}

export function loadLastBackup(uid?: string | null): string {
  return safeGet(`${scopePrefix(uid)}last_backup`) || 'No backup yet';
}

export function saveLastBackup(label: string, uid?: string | null): void {
  safeSet(`${scopePrefix(uid)}last_backup`, label);
}

export function formatCurrentTimestamp(): string {
  const now = new Date();
  const time = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return `Today, ${time}`;
}

export function buildBackupPayload(params: {
  uid: string;
  email: string;
  profile: UserProfile;
  calcSettings: CalcSettings;
  security: AppSecuritySettings;
  attendanceMap?: Record<string, MonthAttendanceMap>;
}): BackupPayload {
  const attendance: Record<string, MonthAttendanceMap> = params.attendanceMap
    ? { ...params.attendanceMap }
    : {};

  if (!params.attendanceMap) {
    const prefix = `${scopePrefix(params.uid)}att_`;
    for (const key of listAllAttendanceKeys(params.uid)) {
      const raw = safeGet(key);
      if (!raw) continue;
      try {
        const suffix = key.slice(prefix.length);
        attendance[`sap_att_${suffix}`] = JSON.parse(raw) as MonthAttendanceMap;
      } catch {
        // Skip corrupted entry
      }
    }
  }

  return {
    app: 'Self Attendance Pro',
    version: 1,
    exportedAt: new Date().toISOString(),
    userEmail: params.email,
    profile: params.profile,
    calcSettings: params.calcSettings,
    security: {
      pinEnabled: params.security.pinEnabled,
      bioEnabled: params.security.bioEnabled,
      hideSalaryByDefault: params.security.hideSalaryByDefault,
    },
    attendance,
  };
}

export function triggerBackupDownload(payload: BackupPayload): string {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Self Attendance Pro Auto Backup.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return formatCurrentTimestamp();
}

export function parseBackupPayload(jsonText: string): BackupPayload {
  const parsed = JSON.parse(jsonText) as Partial<BackupPayload>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid backup file format.');
  }
  return {
    app: 'Self Attendance Pro',
    version: Number(parsed.version) || 1,
    exportedAt: String(parsed.exportedAt || new Date().toISOString()),
    userEmail: String(parsed.userEmail || ''),
    profile: { ...DEFAULT_PROFILE, ...(parsed.profile || {}) },
    calcSettings: { ...DEFAULT_CALC_SETTINGS, ...(parsed.calcSettings || {}) },
    security: {
      pinEnabled: Boolean(parsed.security?.pinEnabled),
      bioEnabled: Boolean(parsed.security?.bioEnabled),
      hideSalaryByDefault: parsed.security?.hideSalaryByDefault !== false,
    },
    attendance: parsed.attendance && typeof parsed.attendance === 'object' ? parsed.attendance : {},
  };
}
