export type ScreenId =
  | 'dashboard'
  | 'card'
  | 'pdf'
  | 'profile'
  | 'settings'
  | 'pin'
  | 'auth';

export type Language = 'en' | 'hi';

export type ThemeMode = 'light' | 'dark';

export type AttendanceStatus = '' | 'P' | 'A' | 'H';

export interface AttendanceRow {
  status: AttendanceStatus;
  hours: string;
  deduction: string;
  signature: string;
}

export type MonthAttendanceMap = Record<number, AttendanceRow>;

export interface UserProfile {
  companyName: string;
  companyAddress: string;
  workerName: string;
  workerId: string;
  workerAddress: string;
  mobile: string;
  photoDataUrl: string;
}

export interface CalcSettings {
  dayRate: number;
  allTimeRate: number;
  stdHrs: number;
  mode: 'all' | 'extra';
}

export interface AppSecuritySettings {
  pin: string;
  pinEnabled: boolean;
  bioEnabled: boolean;
  hideSalaryByDefault: boolean;
}

export interface MonthSummary {
  present: number;
  absent: number;
  halfDays: number;
  paidDays: number;
  totalHours: number;
  extraOnlyHours: number;
  eligibleHours: number;
  totalDeduction: number;
  totalSalary: number;
  netSalary: number;
}

export interface BackupPayload {
  app: 'Self Attendance Pro';
  version: number;
  exportedAt: string;
  userEmail: string;
  profile: UserProfile;
  calcSettings: CalcSettings;
  security: {
    pinEnabled: boolean;
    bioEnabled: boolean;
    hideSalaryByDefault: boolean;
  };
  attendance: Record<string, MonthAttendanceMap>;
}
