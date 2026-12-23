import type {
  CalcSettings,
  Language,
  MonthAttendanceMap,
  MonthSummary,
  UserProfile,
} from '../types';
import { daysInMonth, formatINR } from './calculations';
import { getMonthName } from './i18n';

const BRAND_BLUE = '#0047C1';
const TEXT_DARK = '#191B24';
const TEXT_MUTED = '#434655';
const SURFACE_TINT = '#F2F3FF';
const SURFACE_SUBTLE = '#F8F9FF';
const BORDER_COLOR = '#C3C6D8';
const GREEN_TEXT = '#15803D';
const GREEN_BG = '#DCFCE7';
const RED_TEXT = '#BA1A1A';
const RED_BG = '#FFDAD6';
const AMBER_TEXT = '#B45309';
const AMBER_BG = '#FEF3C7';

const FONT_BODY = '"Radio Canada Big", "Red Hat Text", "Noto Sans Devanagari", system-ui, sans-serif';
const FONT_HEAD = '"Red Hat Text", "Radio Canada Big", "Noto Sans Devanagari", system-ui, sans-serif';
const FONT_MONO = '"Red Hat Mono", ui-monospace, monospace';

function sanitizeFilePart(value: string): string {
  return (
    value
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || 'Worker'
  );
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (!text) return '';
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (clipped.length > 1 && ctx.measureText(`${clipped}…`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}…`;
}

export interface GeneratedImageResult {
  filename: string;
  blob: Blob;
  dataUrl: string;
}

/**
 * Generates a crisp high-resolution PNG photo combining the worker's
 * monthly Attendance Card and Salary Slip for sharing directly on WhatsApp.
 */
export async function generateReportImage(params: {
  year: number;
  monthIndex: number;
  monthData: MonthAttendanceMap;
  summary: MonthSummary;
  profile: UserProfile;
  calcSettings: CalcSettings;
  lang?: Language;
  mode?: 'slip' | 'card';
}): Promise<GeneratedImageResult> {
  const {
    year,
    monthIndex,
    monthData,
    summary,
    profile,
    calcSettings,
    lang = 'en',
    mode = 'slip',
  } = params;

  if (typeof document === 'undefined') {
    throw new Error('Image generation requires a browser environment.');
  }

  // Ensure web fonts are loaded for crisp Hindi & typography rendering
  if (document.fonts && typeof document.fonts.ready !== 'undefined') {
    try {
      await document.fonts.ready;
    } catch {
      // Continue with fallback system fonts
    }
  }

  const width = 1080;
  const pad = 44;
  const innerW = width - pad * 2;
  const totalDays = daysInMonth(year, monthIndex);
  const leftCount = Math.ceil(totalDays / 2);
  const rowH = 34;
  const tableHeaderH = 38;
  const registerHeight = tableHeaderH + leftCount * rowH;

  // Compute exact total height dynamically
  const headerH = 128;
  const workerStripH = 88;
  const totalsH = 112;
  const salarySectionH = mode === 'slip' ? 276 : 0;
  const netBarH = mode === 'slip' ? 88 : 66;
  const footerH = 112;
  const gap = 20;

  const height =
    pad +
    headerH +
    workerStripH +
    gap +
    totalsH +
    gap +
    (mode === 'slip' ? salarySectionH + gap : 0) +
    registerHeight +
    46 +
    gap +
    netBarH +
    footerH +
    pad;

  const scale = 2; // Sharp 2160px wide PNG for crisp zoom on WhatsApp
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize image canvas.');
  }
  ctx.scale(scale, scale);

  // White paper background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Outer card border
  drawRoundedRect(ctx, pad - 12, pad - 12, innerW + 24, height - pad * 2 + 24, 18);
  ctx.strokeStyle = BORDER_COLOR;
  ctx.lineWidth = 2;
  ctx.stroke();

  let y = pad;

  // --- Company Header Banner ---
  drawRoundedRect(ctx, pad, y, innerW, headerH, 14);
  ctx.fillStyle = SURFACE_TINT;
  ctx.fill();
  ctx.strokeStyle = BORDER_COLOR;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Top brand accent strip
  ctx.save();
  drawRoundedRect(ctx, pad, y, innerW, headerH, 14);
  ctx.clip();
  ctx.fillStyle = BRAND_BLUE;
  ctx.fillRect(pad, y, innerW, 10);
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = BRAND_BLUE;
  ctx.font = `700 34px ${FONT_HEAD}`;
  ctx.fillText(
    truncateText(ctx, profile.companyName || 'Self Attendance Pro', innerW - 48),
    width / 2,
    y + 54,
  );

  ctx.fillStyle = TEXT_MUTED;
  ctx.font = `500 19px ${FONT_BODY}`;
  ctx.fillText(
    truncateText(ctx, profile.companyAddress || 'Attendance & Salary Record', innerW - 48),
    width / 2,
    y + 92,
  );

  y += headerH;

  // --- Worker & Month Strip ---
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(pad + 1, y, innerW - 2, workerStripH);
  ctx.strokeStyle = BORDER_COLOR;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pad, y + workerStripH);
  ctx.lineTo(pad + innerW, y + workerStripH);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = TEXT_DARK;
  ctx.font = `700 26px ${FONT_HEAD}`;
  ctx.fillText(
    truncateText(ctx, profile.workerName || 'Worker', innerW * 0.62),
    pad + 18,
    y + 32,
  );

  ctx.fillStyle = TEXT_MUTED;
  ctx.font = `500 18px ${FONT_MONO}`;
  ctx.fillText(`ID: ${profile.workerId || '—'}`, pad + 18, y + 63);

  ctx.textAlign = 'right';
  ctx.fillStyle = BRAND_BLUE;
  ctx.font = `700 25px ${FONT_HEAD}`;
  ctx.fillText(`${getMonthName(monthIndex, lang)} ${year}`, pad + innerW - 18, y + 32);

  ctx.fillStyle = TEXT_MUTED;
  ctx.font = `500 17px ${FONT_BODY}`;
  ctx.fillText(
    mode === 'slip'
      ? lang === 'hi'
        ? 'वेतन पर्ची और उपस्थिति सारांश'
        : 'Salary Slip & Monthly Summary'
      : lang === 'hi'
        ? 'मासिक उपस्थिति कार्ड'
        : 'Monthly Attendance Card',
    pad + innerW - 18,
    y + 63,
  );

  y += workerStripH + gap;

  // --- Attendance Totals KPI Row ---
  const kpis = [
    {
      label: lang === 'hi' ? 'उपस्थित (P)' : 'Present',
      value: String(summary.present),
      color: GREEN_TEXT,
      bg: GREEN_BG,
    },
    {
      label: lang === 'hi' ? 'अनुपस्थित (A)' : 'Absent',
      value: String(summary.absent),
      color: RED_TEXT,
      bg: RED_BG,
    },
    {
      label: lang === 'hi' ? 'आधा दिन (½)' : 'Half Day',
      value: String(summary.halfDays),
      color: AMBER_TEXT,
      bg: AMBER_BG,
    },
    {
      label: lang === 'hi' ? 'भुगतान दिन' : 'Paid Days',
      value: summary.paidDays.toFixed(1),
      color: BRAND_BLUE,
      bg: SURFACE_TINT,
    },
    {
      label: lang === 'hi' ? 'कुल घंटे' : 'All Time',
      value: `${summary.totalHours.toFixed(1)}h`,
      color: TEXT_DARK,
      bg: SURFACE_SUBTLE,
    },
    {
      label: lang === 'hi' ? 'उपादेयता' : 'Deduction',
      value: formatINR(summary.totalDeduction),
      color: RED_TEXT,
      bg: SURFACE_SUBTLE,
    },
  ];

  const kpiGap = 12;
  const kpiW = (innerW - kpiGap * (kpis.length - 1)) / kpis.length;
  kpis.forEach((kpi, idx) => {
    const kx = pad + idx * (kpiW + kpiGap);
    drawRoundedRect(ctx, kx, y, kpiW, totalsH, 12);
    ctx.fillStyle = kpi.bg;
    ctx.fill();
    ctx.strokeStyle = BORDER_COLOR;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = TEXT_MUTED;
    ctx.font = `600 15px ${FONT_BODY}`;
    ctx.fillText(kpi.label, kx + kpiW / 2, y + 32);

    ctx.fillStyle = kpi.color;
    ctx.font = `700 ${kpi.value.length > 6 ? 24 : 30}px ${FONT_HEAD}`;
    ctx.fillText(kpi.value, kx + kpiW / 2, y + 74);
  });

  y += totalsH + gap;

  // --- Salary Calculation Breakdown (Slip mode) ---
  if (mode === 'slip') {
    drawRoundedRect(ctx, pad, y, innerW, salarySectionH, 14);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = BORDER_COLOR;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Section title bar
    ctx.save();
    drawRoundedRect(ctx, pad, y, innerW, salarySectionH, 14);
    ctx.clip();
    ctx.fillStyle = BRAND_BLUE;
    ctx.fillRect(pad, y, innerW, 44);
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 20px ${FONT_HEAD}`;
    ctx.fillText(
      lang === 'hi' ? 'वेतन गणना विवरण' : 'Salary Calculation Breakdown',
      pad + 20,
      y + 23,
    );

    const calcRows: Array<[string, string, string?]> = [
      [
        lang === 'hi' ? '1. प्रति दिन दर' : '1. Day Rate',
        `${formatINR(calcSettings.dayRate)} / day`,
      ],
      [
        lang === 'hi' ? '2. ऑल टाइम दर' : '2. All Time Rate',
        `${formatINR(calcSettings.allTimeRate)} / hr (${calcSettings.mode === 'extra' ? 'Extra > Std' : 'All Hrs'}, Std ${calcSettings.stdHrs}h)`,
      ],
      [
        lang === 'hi' ? '3. कुल भुगतान दिन' : '3. Total Paid Days',
        `${summary.paidDays.toFixed(1)} days`,
      ],
      [
        lang === 'hi' ? '4. पात्र घंटे' : '4. Eligible Hours',
        `${summary.eligibleHours.toFixed(1)} hrs`,
      ],
      [
        lang === 'hi' ? '5. कुल वेतन (Gross)' : '5. Gross Total Salary',
        formatINR(summary.totalSalary),
      ],
      [
        lang === 'hi' ? '6. कुल उपादेयता (Deduction)' : '6. Total Deduction',
        `-${formatINR(summary.totalDeduction)}`,
        RED_TEXT,
      ],
    ];

    const cRowH = (salarySectionH - 44) / calcRows.length;
    calcRows.forEach(([label, val, valColor], idx) => {
      const ry = y + 44 + idx * cRowH;
      if (idx % 2 === 1) {
        ctx.fillStyle = SURFACE_SUBTLE;
        ctx.fillRect(pad + 1, ry, innerW - 2, cRowH);
      }
      if (idx < calcRows.length - 1) {
        ctx.strokeStyle = '#E4E6F2';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pad + 16, ry + cRowH);
        ctx.lineTo(pad + innerW - 16, ry + cRowH);
        ctx.stroke();
      }
      ctx.textAlign = 'left';
      ctx.fillStyle = TEXT_DARK;
      ctx.font = `500 18px ${FONT_BODY}`;
      ctx.fillText(label, pad + 20, ry + cRowH / 2 + 1);

      ctx.textAlign = 'right';
      ctx.fillStyle = valColor || TEXT_DARK;
      ctx.font = `700 19px ${FONT_MONO}`;
      ctx.fillText(val, pad + innerW - 20, ry + cRowH / 2 + 1);
    });

    y += salarySectionH + gap;
  }

  // --- Two-Column Day-by-Day Attendance Register ---
  ctx.textAlign = 'left';
  ctx.fillStyle = TEXT_DARK;
  ctx.font = `700 20px ${FONT_HEAD}`;
  ctx.fillText(
    lang === 'hi' ? 'दैनिक उपस्थिति विवरण' : 'Day-by-Day Attendance Register',
    pad + 4,
    y + 18,
  );
  y += 38;

  const colGap = 16;
  const colW = (innerW - colGap) / 2;

  const drawSubTable = (startX: number, startDay: number, endDay: number) => {
    const tHeight = tableHeaderH + leftCount * rowH;
    drawRoundedRect(ctx, startX, y, colW, tHeight, 10);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = BORDER_COLOR;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Header
    ctx.save();
    drawRoundedRect(ctx, startX, y, colW, tHeight, 10);
    ctx.clip();
    ctx.fillStyle = SURFACE_TINT;
    ctx.fillRect(startX, y, colW, tableHeaderH);
    ctx.restore();

    const cDate = startX + 32;
    const cStatus = startX + 94;
    const cHrs = startX + 178;
    const cDed = startX + 278;
    const cSig = startX + 394;

    ctx.textAlign = 'center';
    ctx.fillStyle = TEXT_DARK;
    ctx.font = `700 14px ${FONT_BODY}`;
    ctx.fillText('Date', cDate, y + tableHeaderH / 2);
    ctx.fillText('P/A', cStatus, y + tableHeaderH / 2);
    ctx.fillText('Hrs', cHrs, y + tableHeaderH / 2);
    ctx.fillText(lang === 'hi' ? 'कटौती' : 'Ded.', cDed, y + tableHeaderH / 2);
    ctx.fillText('Sign', cSig, y + tableHeaderH / 2);

    ctx.strokeStyle = BORDER_COLOR;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(startX, y + tableHeaderH);
    ctx.lineTo(startX + colW, y + tableHeaderH);
    ctx.stroke();

    for (let i = 0; i < leftCount; i++) {
      const day = startDay + i;
      const ry = y + tableHeaderH + i * rowH;
      if (i % 2 === 1) {
        ctx.fillStyle = '#FAFAFE';
        ctx.fillRect(startX + 1, ry, colW - 2, rowH);
      }
      if (i < leftCount - 1) {
        ctx.strokeStyle = '#E6E8F2';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(startX + 1, ry + rowH);
        ctx.lineTo(startX + colW - 1, ry + rowH);
        ctx.stroke();
      }
      if (day > endDay) continue;

      const row = monthData[day];
      const status = row?.status || '';
      const statusText = status === 'P' ? 'P' : status === 'A' ? 'A' : status === 'H' ? '½' : '—';
      const hrsVal = row?.hours && parseFloat(row.hours) > 0 ? row.hours : '—';
      const dedVal =
        row?.deduction && parseFloat(row.deduction) > 0
          ? `₹${Math.round(parseFloat(row.deduction))}`
          : '—';
      const sigVal = row?.signature ? truncateText(ctx, row.signature, 110) : '';

      ctx.textAlign = 'center';
      ctx.fillStyle = TEXT_DARK;
      ctx.font = `600 15px ${FONT_MONO}`;
      ctx.fillText(String(day).padStart(2, '0'), cDate, ry + rowH / 2 + 1);

      if (status) {
        const badgeBg = status === 'P' ? GREEN_BG : status === 'A' ? RED_BG : AMBER_BG;
        const badgeFg = status === 'P' ? GREEN_TEXT : status === 'A' ? RED_TEXT : AMBER_TEXT;
        drawRoundedRect(ctx, cStatus - 20, ry + 5, 40, rowH - 10, 6);
        ctx.fillStyle = badgeBg;
        ctx.fill();
        ctx.fillStyle = badgeFg;
        ctx.font = `700 14px ${FONT_HEAD}`;
        ctx.fillText(statusText, cStatus, ry + rowH / 2 + 1);
      } else {
        ctx.fillStyle = '#9BA0B4';
        ctx.font = `500 14px ${FONT_BODY}`;
        ctx.fillText('—', cStatus, ry + rowH / 2 + 1);
      }

      ctx.fillStyle = TEXT_DARK;
      ctx.font = `500 14px ${FONT_MONO}`;
      ctx.fillText(hrsVal, cHrs, ry + rowH / 2 + 1);

      ctx.fillStyle = dedVal === '—' ? '#9BA0B4' : RED_TEXT;
      ctx.font = `600 14px ${FONT_MONO}`;
      ctx.fillText(dedVal, cDed, ry + rowH / 2 + 1);

      ctx.fillStyle = TEXT_MUTED;
      ctx.font = `500 13px ${FONT_BODY}`;
      ctx.fillText(sigVal, cSig, ry + rowH / 2 + 1);
    }
  };

  drawSubTable(pad, 1, leftCount);
  drawSubTable(pad + colW + colGap, leftCount + 1, totalDays);

  y += registerHeight + gap + 8;

  // --- Net Salary Highlight Banner ---
  drawRoundedRect(ctx, pad, y, innerW, netBarH, 14);
  ctx.fillStyle = SURFACE_TINT;
  ctx.fill();
  ctx.strokeStyle = BRAND_BLUE;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = BRAND_BLUE;
  ctx.font = `700 ${mode === 'slip' ? 24 : 20}px ${FONT_HEAD}`;
  ctx.fillText(
    mode === 'slip'
      ? lang === 'hi'
        ? '7. शुद्ध देय वेतन (Net Salary)'
        : '7. Net Payable Salary'
      : lang === 'hi'
        ? 'कुल शुद्ध वेतन (Net Salary)'
        : 'Total Net Payable Salary',
    pad + 24,
    y + netBarH / 2 + 1,
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = BRAND_BLUE;
  ctx.font = `700 ${mode === 'slip' ? 38 : 30}px ${FONT_HEAD}`;
  ctx.fillText(formatINR(summary.netSalary), pad + innerW - 24, y + netBarH / 2 + 2);

  y += netBarH;

  // --- Signature Footer ---
  const lineY = y + 58;
  ctx.strokeStyle = TEXT_MUTED;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pad + 16, lineY);
  ctx.lineTo(pad + 260, lineY);
  ctx.moveTo(pad + innerW - 260, lineY);
  ctx.lineTo(pad + innerW - 16, lineY);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = TEXT_MUTED;
  ctx.font = `600 16px ${FONT_BODY}`;
  ctx.fillText(lang === 'hi' ? 'वर्कर हस्ताक्षर' : 'Worker Signature', pad + 16, lineY + 24);

  ctx.textAlign = 'right';
  ctx.fillText(
    lang === 'hi' ? 'अधिकृत हस्ताक्षर' : 'Authorized Signature',
    pad + innerW - 16,
    lineY + 24,
  );

  ctx.textAlign = 'center';
  ctx.fillStyle = '#8D90A1';
  ctx.font = `500 14px ${FONT_BODY}`;
  ctx.fillText(
    `Self Attendance Pro • ${new Date().toLocaleDateString('en-IN')}`,
    width / 2,
    lineY + 46,
  );

  const monthSlug = getMonthName(monthIndex, 'en');
  const prefix = mode === 'slip' ? 'Salary-Slip' : 'Attendance-Card';
  const filename = `${prefix}-${sanitizeFilePart(profile.workerName)}-${monthSlug}-${year}.png`;
  const dataUrl = canvas.toDataURL('image/png');

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result);
      else reject(new Error('Could not encode PNG image.'));
    }, 'image/png');
  });

  return { filename, blob, dataUrl };
}

export function downloadImageResult(result: GeneratedImageResult): void {
  const url = URL.createObjectURL(result.blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = result.filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Shares the actual PNG photo file (never plain summary text) via the native
 * OS Share Sheet (where WhatsApp appears directly as a photo share target).
 * Returns true if the OS share dialog opened and completed.
 */
export async function tryShareImageFile(
  blob: Blob,
  filename: string,
  title: string,
): Promise<'shared' | 'cancelled' | 'unsupported'> {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return 'unsupported';
  }
  const file = new File([blob], filename, { type: 'image/png' });
  if (typeof navigator.canShare !== 'function' || !navigator.canShare({ files: [file] })) {
    return 'unsupported';
  }
  try {
    await navigator.share({
      title,
      files: [file],
    });
    return 'shared';
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return 'cancelled';
    }
    return 'unsupported';
  }
}

export async function tryCopyImageToClipboard(blob: Blob): Promise<boolean> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.clipboard ||
    typeof navigator.clipboard.write !== 'function' ||
    typeof ClipboardItem === 'undefined'
  ) {
    return false;
  }
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return true;
  } catch {
    return false;
  }
}
