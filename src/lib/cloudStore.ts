import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type {
  AppSecuritySettings,
  AttendanceRow,
  CalcSettings,
  MonthAttendanceMap,
  UserProfile,
} from '../types';
import { calculateMonthSummary } from './calculations';
import { sha256Hex } from './crypto';
import { db, handleFirestoreError, OperationType } from './firebase';

export interface CloudUserBundle {
  exists: boolean;
  email: string;
  profile: UserProfile;
  calcSettings: CalcSettings;
  security: {
    pinEnabled: boolean;
    bioEnabled: boolean;
    hideSalaryByDefault: boolean;
    pinHash: string;
  };
  lastDriveBackupAt: string;
  lastDriveFileId: string;
}

export const EMPTY_PROFILE: UserProfile = {
  companyName: '',
  companyAddress: '',
  workerName: '',
  workerId: '',
  workerAddress: '',
  mobile: '',
  photoDataUrl: '',
};

export const DEFAULT_CLOUD_CALC: CalcSettings = {
  dayRate: 650,
  allTimeRate: 80,
  stdHrs: 9,
  mode: 'all',
};

export function toMonthKey(year: number, monthIndex: number): string {
  return `${year}_${String(monthIndex + 1).padStart(2, '0')}`;
}

function clampString(val: string | undefined | null, maxLen: number): string {
  return (val || '').trim().slice(0, maxLen);
}

function clampNumber(val: number, min: number, max: number, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function sanitizeEntriesMap(entries: MonthAttendanceMap): Record<string, AttendanceRow> {
  const sanitized: Record<string, AttendanceRow> = {};
  for (let d = 1; d <= 31; d++) {
    const row = entries[d];
    if (!row) continue;
    const status = row.status === 'P' || row.status === 'A' || row.status === 'H' ? row.status : '';
    const hours = clampString(row.hours, 12);
    const deduction = clampString(row.deduction, 16);
    const signature = clampString(row.signature, 40);
    if (status || hours || deduction || signature) {
      sanitized[String(d)] = { status, hours, deduction, signature };
    }
  }
  return sanitized;
}

export async function fetchUserDoc(uid: string): Promise<CloudUserBundle | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      exists: true,
      email: String(data.email || ''),
      profile: {
        companyName: String(data.companyName || ''),
        companyAddress: String(data.companyAddress || ''),
        workerName: String(data.workerName || ''),
        workerId: String(data.workerId || ''),
        workerAddress: String(data.workerAddress || ''),
        mobile: String(data.mobile || ''),
        photoDataUrl: String(data.photoDataUrl || ''),
      },
      calcSettings: {
        dayRate: clampNumber(data.dayRate, 0, 1000000, DEFAULT_CLOUD_CALC.dayRate),
        allTimeRate: clampNumber(data.allTimeRate, 0, 100000, DEFAULT_CLOUD_CALC.allTimeRate),
        stdHrs: clampNumber(data.stdHrs, 1, 24, DEFAULT_CLOUD_CALC.stdHrs),
        mode: data.allTimeMode === 'extra' ? 'extra' : 'all',
      },
      security: {
        pinEnabled: Boolean(data.pinEnabled),
        bioEnabled: Boolean(data.bioEnabled),
        hideSalaryByDefault: data.hideSalaryByDefault !== false,
        pinHash: String(data.pinHash || ''),
      },
      lastDriveBackupAt: String(data.lastDriveBackupAt || ''),
      lastDriveFileId: String(data.lastDriveFileId || ''),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createUserDoc(params: {
  uid: string;
  email: string;
  workerName?: string;
}): Promise<CloudUserBundle> {
  const path = `users/${params.uid}`;
  const defaultProfile: UserProfile = {
    companyName: '',
    companyAddress: '',
    workerName: clampString(params.workerName || '', 120),
    workerId: '',
    workerAddress: '',
    mobile: '',
    photoDataUrl: '',
  };
  const payload = {
    ownerId: params.uid,
    email: clampString(params.email, 254),
    companyName: defaultProfile.companyName,
    companyAddress: defaultProfile.companyAddress,
    workerName: defaultProfile.workerName,
    workerId: defaultProfile.workerId,
    workerAddress: defaultProfile.workerAddress,
    mobile: defaultProfile.mobile,
    photoDataUrl: '',
    dayRate: DEFAULT_CLOUD_CALC.dayRate,
    allTimeRate: DEFAULT_CLOUD_CALC.allTimeRate,
    stdHrs: DEFAULT_CLOUD_CALC.stdHrs,
    allTimeMode: DEFAULT_CLOUD_CALC.mode,
    pinEnabled: false,
    bioEnabled: false,
    hideSalaryByDefault: true,
    pinHash: '',
    lastDriveBackupAt: '',
    lastDriveFileId: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', params.uid), payload);
    return {
      exists: true,
      email: payload.email,
      profile: defaultProfile,
      calcSettings: DEFAULT_CLOUD_CALC,
      security: {
        pinEnabled: false,
        bioEnabled: false,
        hideSalaryByDefault: true,
        pinHash: '',
      },
      lastDriveBackupAt: '',
      lastDriveFileId: '',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserProfileInCloud(
  uid: string,
  email: string,
  profile: UserProfile,
): Promise<void> {
  const path = `users/${uid}`;
  const safePhoto =
    profile.photoDataUrl && profile.photoDataUrl.length <= 250000
      ? profile.photoDataUrl
      : '';
  try {
    await updateDoc(doc(db, 'users', uid), {
      email: clampString(email, 254),
      companyName: clampString(profile.companyName, 120),
      companyAddress: clampString(profile.companyAddress, 260),
      workerName: clampString(profile.workerName, 120),
      workerId: clampString(profile.workerId, 64),
      workerAddress: clampString(profile.workerAddress, 260),
      mobile: clampString(profile.mobile, 32),
      photoDataUrl: safePhoto,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCalcSettingsInCloud(
  uid: string,
  calc: CalcSettings,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      dayRate: clampNumber(calc.dayRate, 0, 1000000, DEFAULT_CLOUD_CALC.dayRate),
      allTimeRate: clampNumber(calc.allTimeRate, 0, 100000, DEFAULT_CLOUD_CALC.allTimeRate),
      stdHrs: clampNumber(calc.stdHrs, 1, 24, DEFAULT_CLOUD_CALC.stdHrs),
      allTimeMode: calc.mode === 'extra' ? 'extra' : 'all',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateSecurityInCloud(
  uid: string,
  sec: AppSecuritySettings,
): Promise<string> {
  const path = `users/${uid}`;
  const pinHash = /^\d{4}$/.test(sec.pin) ? await sha256Hex(sec.pin) : '';
  try {
    await updateDoc(doc(db, 'users', uid), {
      pinEnabled: Boolean(sec.pinEnabled),
      bioEnabled: Boolean(sec.bioEnabled),
      hideSalaryByDefault: Boolean(sec.hideSalaryByDefault),
      pinHash,
      updatedAt: serverTimestamp(),
    });
    return pinHash;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateDriveMetaInCloud(
  uid: string,
  lastDriveBackupAt: string,
  lastDriveFileId: string,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      lastDriveBackupAt: clampString(lastDriveBackupAt, 80),
      lastDriveFileId: clampString(lastDriveFileId, 128),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchMonthFromCloud(
  uid: string,
  year: number,
  monthIndex: number,
): Promise<MonthAttendanceMap> {
  const monthKey = toMonthKey(year, monthIndex);
  const path = `users/${uid}/months/${monthKey}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'months', monthKey));
    if (!snap.exists()) return {};
    const data = snap.data();
    const rawEntries = (data.entries || {}) as Record<string, AttendanceRow>;
    const mapped: MonthAttendanceMap = {};
    for (const [k, v] of Object.entries(rawEntries)) {
      const dayNum = Number(k);
      if (Number.isInteger(dayNum) && dayNum >= 1 && dayNum <= 31 && v) {
        mapped[dayNum] = {
          status: v.status === 'P' || v.status === 'A' || v.status === 'H' ? v.status : '',
          hours: String(v.hours || ''),
          deduction: String(v.deduction || ''),
          signature: String(v.signature || ''),
        };
      }
    }
    return mapped;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function listUserMonthsFromCloud(
  uid: string,
  maxMonths = 36,
): Promise<Record<string, MonthAttendanceMap>> {
  const path = `users/${uid}/months`;
  try {
    const q = query(
      collection(db, 'users', uid, 'months'),
      where('ownerId', '==', uid),
      limit(maxMonths),
    );
    const snap = await getDocs(q);
    const result: Record<string, MonthAttendanceMap> = {};
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      const rawEntries = (data.entries || {}) as Record<string, AttendanceRow>;
      const mapped: MonthAttendanceMap = {};
      for (const [k, v] of Object.entries(rawEntries)) {
        const dayNum = Number(k);
        if (Number.isInteger(dayNum) && dayNum >= 1 && dayNum <= 31 && v) {
          mapped[dayNum] = {
            status: v.status === 'P' || v.status === 'A' || v.status === 'H' ? v.status : '',
            hours: String(v.hours || ''),
            deduction: String(v.deduction || ''),
            signature: String(v.signature || ''),
          };
        }
      }
      result[`sap_att_${docSnap.id}`] = mapped;
    });
    return result;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveMonthToCloud(
  uid: string,
  year: number,
  monthIndex: number,
  monthData: MonthAttendanceMap,
  calcSettings: CalcSettings,
): Promise<void> {
  const monthKey = toMonthKey(year, monthIndex);
  const path = `users/${uid}/months/${monthKey}`;
  const entries = sanitizeEntriesMap(monthData);
  const summary = calculateMonthSummary(year, monthIndex, monthData, calcSettings);
  const ref = doc(db, 'users', uid, 'months', monthKey);

  try {
    const existingSnap = await getDoc(ref);
    const common = {
      entries,
      summaryPresent: Math.min(31, Math.max(0, Math.round(summary.present))),
      summaryAbsent: Math.min(31, Math.max(0, Math.round(summary.absent))),
      summaryHalf: Math.min(31, Math.max(0, Math.round(summary.halfDays))),
      summaryHours: clampNumber(summary.totalHours, 0, 1000, 0),
      summaryDeduction: clampNumber(summary.totalDeduction, 0, 10000000, 0),
      updatedAt: serverTimestamp(),
    };

    if (existingSnap.exists()) {
      await updateDoc(ref, common);
    } else {
      await setDoc(ref, {
        ownerId: uid,
        year,
        month: monthIndex + 1,
        ...common,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteMonthFromCloud(
  uid: string,
  year: number,
  monthIndex: number,
): Promise<void> {
  const monthKey = toMonthKey(year, monthIndex);
  const path = `users/${uid}/months/${monthKey}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'months', monthKey));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteAllMonthsFromCloud(uid: string): Promise<number> {
  const path = `users/${uid}/months`;
  try {
    const q = query(
      collection(db, 'users', uid, 'months'),
      where('ownerId', '==', uid),
      limit(120),
    );
    const snap = await getDocs(q);
    if (snap.empty) return 0;
    const batch = writeBatch(db);
    snap.forEach((docSnap) => batch.delete(docSnap.ref));
    await batch.commit();
    return snap.size;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
