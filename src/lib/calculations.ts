import type { CalcSettings, MonthAttendanceMap, MonthSummary } from '../types';
import { getMonthName } from './i18n';

export function daysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

export function formatINR(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function calculateMonthSummary(
  year: number,
  monthIndex: number,
  monthData: MonthAttendanceMap,
  settings: CalcSettings,
): MonthSummary {
  const totalDays = daysInMonth(year, monthIndex);
  let present = 0;
  let absent = 0;
  let halfDays = 0;
  let totalHours = 0;
  let extraOnlyHours = 0;
  let totalDeduction = 0;

  for (let d = 1; d <= totalDays; d++) {
    const row = monthData[d];
    if (!row) continue;
    if (row.status === 'P') present++;
    else if (row.status === 'A') absent++;
    else if (row.status === 'H') halfDays++;

    const entered = parseFloat(row.hours) || 0;
    totalHours += entered;
    if (entered > settings.stdHrs) {
      extraOnlyHours += entered - settings.stdHrs;
    }
    totalDeduction += parseFloat(row.deduction) || 0;
  }

  const paidDays = present + halfDays * 0.5;
  const eligibleHours = settings.mode === 'extra' ? extraOnlyHours : totalHours;
  const totalSalary = paidDays * settings.dayRate + eligibleHours * settings.allTimeRate;
  const netSalary = totalSalary - totalDeduction;

  return {
    present,
    absent,
    halfDays,
    paidDays,
    totalHours,
    extraOnlyHours,
    eligibleHours,
    totalDeduction,
    totalSalary,
    netSalary,
  };
}

export function buildPlainShareSummary(params: {
  year: number;
  monthIndex: number;
  workerName: string;
  workerId: string;
  companyName: string;
  summary: MonthSummary;
}): string {
  const { year, monthIndex, workerName, workerId, companyName, summary } = params;
  return [
    `Self Attendance Pro (${getMonthName(monthIndex, 'en')} ${year})`,
    `Company: ${companyName}`,
    `Worker: ${workerName} (${workerId})`,
    `Present: ${summary.present} | Absent: ${summary.absent} | Half: ${summary.halfDays}`,
    `Paid Days: ${summary.paidDays.toFixed(1)} | All Time: ${summary.totalHours.toFixed(1)} hrs`,
    `Total उपादेयता: ${formatINR(summary.totalDeduction)}`,
    `Net Salary: ${formatINR(summary.netSalary)}`,
  ].join('\n');
}
