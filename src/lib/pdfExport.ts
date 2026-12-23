import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  CalcSettings,
  Language,
  MonthAttendanceMap,
  MonthSummary,
  UserProfile,
} from '../types';
import { daysInMonth } from './calculations';
import { getMonthName } from './i18n';

const BRAND_BLUE: [number, number, number] = [0, 71, 193];
const TEXT_DARK: [number, number, number] = [25, 27, 36];
const TEXT_MUTED: [number, number, number] = [67, 70, 85];
const SURFACE_TINT: [number, number, number] = [242, 243, 255];
const BORDER_COLOR: [number, number, number] = [195, 198, 216];
const GREEN_TEXT: [number, number, number] = [21, 128, 61];
const RED_TEXT: [number, number, number] = [186, 26, 26];
const AMBER_TEXT: [number, number, number] = [180, 83, 9];

function formatRs(amount: number): string {
  return `Rs. ${Math.round(amount).toLocaleString('en-IN')}`;
}

function hasNonLatin(value: string): boolean {
  // Check for characters outside standard Latin-1/ASCII printable range
  return /[^\u0020-\u007E]/.test(value);
}

function sanitizeFilePart(value: string): string {
  return (
    value
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || 'Worker'
  );
}

interface TextImageResult {
  dataUrl: string;
  widthMm: number;
  heightMm: number;
}

/**
 * Renders Devanagari or other Unicode text onto an offscreen high-DPI canvas
 * so jsPDF embeds crisp glyphs without Helvetica encoding corruption.
 */
function renderUnicodeTextImage(
  text: string,
  fontSizePt: number,
  colorHex: string,
  bold: boolean,
  maxWidthMm: number,
  align: 'left' | 'center' | 'right' = 'left',
): TextImageResult | null {
  if (typeof document === 'undefined') return null;
  const pxPerMm = 12; // ~300 DPI equivalent
  const fontPx = Math.round(fontSizePt * 0.352778 * pxPerMm);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const fontSpec = `${bold ? '700' : '400'} ${fontPx}px "Radio Canada Big", "Red Hat Text", "Noto Sans Devanagari", sans-serif`;
  ctx.font = fontSpec;

  const maxWidthPx = Math.max(120, Math.round(maxWidthMm * pxPerMm));
  const measuredWidth = Math.ceil(ctx.measureText(text).width) + 12;
  const canvasWidth = Math.min(maxWidthPx, Math.max(40, measuredWidth));
  const canvasHeight = Math.ceil(fontPx * 1.45);

  canvas.width = canvasWidth;
  canvas.height = canvasHeight;

  ctx.font = fontSpec;
  ctx.fillStyle = colorHex;
  ctx.textBaseline = 'middle';

  let x = 2;
  if (align === 'center') {
    ctx.textAlign = 'center';
    x = canvasWidth / 2;
  } else if (align === 'right') {
    ctx.textAlign = 'right';
    x = canvasWidth - 2;
  } else {
    ctx.textAlign = 'left';
  }

  ctx.fillText(text, x, canvasHeight / 2, canvasWidth - 4);
  return {
    dataUrl: canvas.toDataURL('image/png'),
    widthMm: canvasWidth / pxPerMm,
    heightMm: canvasHeight / pxPerMm,
  };
}

function drawTextSafe(
  doc: jsPDF,
  text: string,
  x: number,
  y: number,
  options: {
    fontSize: number;
    color: [number, number, number];
    bold?: boolean;
    align?: 'left' | 'center' | 'right';
    maxWidthMm?: number;
  },
): void {
  const safeText = text || '';
  const align = options.align || 'left';
  const bold = Boolean(options.bold);

  if (hasNonLatin(safeText)) {
    const colorHex = `rgb(${options.color[0]}, ${options.color[1]}, ${options.color[2]})`;
    const maxW = options.maxWidthMm || 170;
    const img = renderUnicodeTextImage(safeText, options.fontSize, colorHex, bold, maxW, align);
    if (img) {
      let drawX = x;
      if (align === 'center') drawX = x - img.widthMm / 2;
      else if (align === 'right') drawX = x - img.widthMm;
      const drawY = y - img.heightMm * 0.72;
      doc.addImage(img.dataUrl, 'PNG', drawX, drawY, img.widthMm, img.heightMm);
      return;
    }
  }

  doc.setFont('helvetica', bold ? 'bold' : 'normal');
  doc.setFontSize(options.fontSize);
  doc.setTextColor(options.color[0], options.color[1], options.color[2]);
  doc.text(safeText, x, y, { align });
}

function drawHeaderAndWorkerBlock(
  doc: jsPDF,
  profile: UserProfile,
  year: number,
  monthIndex: number,
  subtitle: string,
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 12;
  const contentWidth = pageWidth - margin * 2;

  // Company Header Banner
  doc.setFillColor(SURFACE_TINT[0], SURFACE_TINT[1], SURFACE_TINT[2]);
  doc.setDrawColor(BORDER_COLOR[0], BORDER_COLOR[1], BORDER_COLOR[2]);
  doc.setLineWidth(0.3);
  doc.rect(margin, 10, contentWidth, 21, 'FD');

  // Top Brand Accent Strip
  doc.setFillColor(BRAND_BLUE[0], BRAND_BLUE[1], BRAND_BLUE[2]);
  doc.rect(margin, 10, contentWidth, 1.8, 'F');

  drawTextSafe(doc, profile.companyName || 'Company Name', pageWidth / 2, 19.5, {
    fontSize: 15,
    color: BRAND_BLUE,
    bold: true,
    align: 'center',
    maxWidthMm: contentWidth - 8,
  });

  drawTextSafe(
    doc,
    profile.companyAddress || 'Self Attendance Pro — Verified Record',
    pageWidth / 2,
    26.5,
    {
      fontSize: 8.5,
      color: TEXT_MUTED,
      align: 'center',
      maxWidthMm: contentWidth - 10,
    },
  );

  // Worker & Month Strip
  const workerY = 31;
  doc.setFillColor(255, 255, 255);
  doc.rect(margin, workerY, contentWidth, 14, 'FD');

  drawTextSafe(doc, profile.workerName || 'Worker', margin + 4, workerY + 5.8, {
    fontSize: 11,
    color: TEXT_DARK,
    bold: true,
    maxWidthMm: contentWidth * 0.62,
  });

  drawTextSafe(doc, `ID: ${profile.workerId || '—'}`, margin + 4, workerY + 11.2, {
    fontSize: 8.5,
    color: TEXT_MUTED,
    maxWidthMm: contentWidth * 0.62,
  });

  const monthTitle = `${getMonthName(monthIndex, 'en')} ${year}`;
  drawTextSafe(doc, monthTitle, pageWidth - margin - 4, workerY + 5.8, {
    fontSize: 10.5,
    color: BRAND_BLUE,
    bold: true,
    align: 'right',
    maxWidthMm: contentWidth * 0.35,
  });

  drawTextSafe(doc, subtitle, pageWidth - margin - 4, workerY + 11.2, {
    fontSize: 8,
    color: TEXT_MUTED,
    align: 'right',
    maxWidthMm: contentWidth * 0.35,
  });

  return workerY + 18;
}

function drawSignatureFooter(doc: jsPDF, y: number): void {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 12;
  const lineWidth = 58;
  const safeY = Math.min(y, 282);

  doc.setDrawColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
  doc.setLineWidth(0.3);
  doc.line(margin + 2, safeY, margin + 2 + lineWidth, safeY);
  doc.line(pageWidth - margin - 2 - lineWidth, safeY, pageWidth - margin - 2, safeY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
  doc.text('Worker Signature', margin + 2, safeY + 4.5);
  doc.text('Authorized Signature', pageWidth - margin - 2, safeY + 4.5, { align: 'right' });

  doc.setFontSize(6.5);
  doc.setTextColor(130, 134, 150);
  doc.text(
    `Generated by Self Attendance Pro • ${new Date().toLocaleDateString('en-IN')}`,
    pageWidth / 2,
    290,
    { align: 'center' },
  );
}

function appendAttendanceTable(
  doc: jsPDF,
  startY: number,
  year: number,
  monthIndex: number,
  monthData: MonthAttendanceMap,
  summary: MonthSummary,
  includeTotalsFoot: boolean,
): number {
  const totalDays = daysInMonth(year, monthIndex);
  const bodyRows: string[][] = [];

  for (let day = 1; day <= totalDays; day++) {
    const row = monthData[day];
    const statusLabel =
      row?.status === 'P' ? 'P' : row?.status === 'A' ? 'A' : row?.status === 'H' ? '1/2' : '—';
    const hrs = row?.hours && parseFloat(row.hours) > 0 ? row.hours : '—';
    const ded =
      row?.deduction && parseFloat(row.deduction) > 0
        ? Math.round(parseFloat(row.deduction)).toLocaleString('en-IN')
        : '—';
    const sig = row?.signature ? (hasNonLatin(row.signature) ? 'Signed' : row.signature) : '';
    bodyRows.push([String(day).padStart(2, '0'), statusLabel, hrs, ded, sig]);
  }

  autoTable(doc, {
    startY,
    margin: { left: 12, right: 12, bottom: 26 },
    head: [['Date', 'P / A', 'All Time (hrs)', 'Deduction (Rs.)', 'Signature']],
    body: bodyRows,
    foot: includeTotalsFoot
      ? [
          [
            'Total',
            `P:${summary.present}  A:${summary.absent}  1/2:${summary.halfDays}`,
            `${summary.totalHours.toFixed(1)} hrs`,
            formatRs(summary.totalDeduction),
            `Net: ${formatRs(summary.netSalary)}`,
          ],
        ]
      : undefined,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 7.5,
      cellPadding: { top: 1.5, bottom: 1.5, left: 2.5, right: 2.5 },
      lineColor: BORDER_COLOR,
      lineWidth: 0.2,
      textColor: TEXT_DARK,
      valign: 'middle',
    },
    headStyles: {
      fillColor: SURFACE_TINT,
      textColor: TEXT_DARK,
      fontStyle: 'bold',
      fontSize: 8,
      halign: 'center',
    },
    footStyles: {
      fillColor: SURFACE_TINT,
      textColor: BRAND_BLUE,
      fontStyle: 'bold',
      fontSize: 7.5,
      halign: 'center',
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 16 },
      1: { halign: 'center', cellWidth: 30 },
      2: { halign: 'right', cellWidth: 30 },
      3: { halign: 'right', cellWidth: 34 },
      4: { halign: 'left' },
    },
    didParseCell(data) {
      if (data.section === 'body' && data.column.index === 1) {
        const val = String(data.cell.raw);
        if (val === 'P') {
          data.cell.styles.textColor = GREEN_TEXT;
          data.cell.styles.fontStyle = 'bold';
        } else if (val === 'A') {
          data.cell.styles.textColor = RED_TEXT;
          data.cell.styles.fontStyle = 'bold';
        } else if (val === '1/2') {
          data.cell.styles.textColor = AMBER_TEXT;
          data.cell.styles.fontStyle = 'bold';
        }
      }
    },
  });

  const lastAutoTable = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable;
  return lastAutoTable?.finalY ?? startY + 120;
}

function triggerPdfDownload(doc: jsPDF, filename: string): Blob {
  const blob = doc.output('blob');
  try {
    doc.save(filename);
  } catch {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  return blob;
}

export interface GeneratedPdfResult {
  filename: string;
  blob: Blob;
}

export function exportAttendanceCardPdf(params: {
  year: number;
  monthIndex: number;
  monthData: MonthAttendanceMap;
  summary: MonthSummary;
  profile: UserProfile;
  includeTotals?: boolean;
}): GeneratedPdfResult {
  const { year, monthIndex, monthData, summary, profile, includeTotals = true } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const startY = drawHeaderAndWorkerBlock(
    doc,
    profile,
    year,
    monthIndex,
    'Single Worker Attendance Card',
  );
  const tableEndY = appendAttendanceTable(
    doc,
    startY,
    year,
    monthIndex,
    monthData,
    summary,
    includeTotals,
  );

  const footerY = Math.max(tableEndY + 22, 266);
  if (footerY > 282) {
    doc.addPage();
    drawSignatureFooter(doc, 32);
  } else {
    drawSignatureFooter(doc, footerY);
  }

  const monthSlug = getMonthName(monthIndex, 'en');
  const filename = `Attendance-Card-${sanitizeFilePart(profile.workerName)}-${monthSlug}-${year}.pdf`;
  const blob = triggerPdfDownload(doc, filename);
  return { filename, blob };
}

export function exportSalarySlipPdf(params: {
  year: number;
  monthIndex: number;
  monthData?: MonthAttendanceMap;
  summary: MonthSummary;
  profile: UserProfile;
  calcSettings: CalcSettings;
  lang?: Language;
  download?: boolean;
}): GeneratedPdfResult {
  const { year, monthIndex, monthData, summary, profile, calcSettings, download = true } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 12;
  const contentWidth = pageWidth - margin * 2;

  let y = drawHeaderAndWorkerBlock(
    doc,
    profile,
    year,
    monthIndex,
    'Salary Slip & Monthly Summary',
  );

  // Attendance Totals Grid
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [
      [
        'Total Present',
        'Total Absent',
        'Half Days',
        'Paid Days',
        'All Time (hrs)',
        'Total Deduction',
      ],
    ],
    body: [
      [
        String(summary.present),
        String(summary.absent),
        String(summary.halfDays),
        summary.paidDays.toFixed(1),
        summary.totalHours.toFixed(1),
        formatRs(summary.totalDeduction),
      ],
    ],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      halign: 'center',
      valign: 'middle',
      lineColor: BORDER_COLOR,
      lineWidth: 0.25,
      cellPadding: 3.5,
      fontSize: 10.5,
      fontStyle: 'bold',
      textColor: TEXT_DARK,
    },
    headStyles: {
      fillColor: SURFACE_TINT,
      textColor: TEXT_MUTED,
      fontSize: 7.5,
      fontStyle: 'bold',
    },
    didParseCell(data) {
      if (data.section === 'body') {
        if (data.column.index === 0) data.cell.styles.textColor = GREEN_TEXT;
        if (data.column.index === 1) data.cell.styles.textColor = RED_TEXT;
        if (data.column.index === 2) data.cell.styles.textColor = AMBER_TEXT;
        if (data.column.index === 3) data.cell.styles.textColor = BRAND_BLUE;
      }
    },
  });

  const lastTable1 = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable;
  y = (lastTable1?.finalY ?? y + 26) + 8;

  // Section Heading: Salary Calculation
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(TEXT_DARK[0], TEXT_DARK[1], TEXT_DARK[2]);
  doc.text('Salary Calculation Breakdown', margin, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Parameter', 'Value']],
    body: [
      ['1. Day Rate', `${formatRs(calcSettings.dayRate)} / day`],
      ['2. All Time Rate', `${formatRs(calcSettings.allTimeRate)} / hr`],
      ['Standard Working Hours / Day', `${calcSettings.stdHrs} hrs`],
      [
        'All Time Mode',
        calcSettings.mode === 'extra' ? 'Extra Hours Only (> Std)' : 'All Entered Hours',
      ],
      ['3. Total Paid Days', `${summary.paidDays.toFixed(1)} days`],
      ['4. Eligible Hours', `${summary.eligibleHours.toFixed(1)} hrs`],
      ['5. Gross Total Salary', formatRs(summary.totalSalary)],
      ['6. Total Deduction', `- ${formatRs(summary.totalDeduction)}`],
    ],
    theme: 'striped',
    styles: {
      font: 'helvetica',
      fontSize: 9.5,
      cellPadding: { top: 3.2, bottom: 3.2, left: 4, right: 4 },
      textColor: TEXT_DARK,
      lineColor: BORDER_COLOR,
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: BRAND_BLUE,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: contentWidth * 0.6 },
      1: { halign: 'right', fontStyle: 'bold' },
    },
    didParseCell(data) {
      if (data.section === 'body' && data.row.index === 7 && data.column.index === 1) {
        data.cell.styles.textColor = RED_TEXT;
      }
    },
  });

  const lastTable2 = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable;
  y = (lastTable2?.finalY ?? y + 70) + 5;

  // Net Salary Highlight Card
  doc.setFillColor(SURFACE_TINT[0], SURFACE_TINT[1], SURFACE_TINT[2]);
  doc.setDrawColor(BRAND_BLUE[0], BRAND_BLUE[1], BRAND_BLUE[2]);
  doc.setLineWidth(0.6);
  doc.rect(margin, y, contentWidth, 17, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(BRAND_BLUE[0], BRAND_BLUE[1], BRAND_BLUE[2]);
  doc.text('7. Net Payable Salary', margin + 5, y + 10.5);

  doc.setFontSize(18);
  doc.text(formatRs(summary.netSalary), pageWidth - margin - 5, y + 11.2, { align: 'right' });

  // Signature Footer on Page 1
  drawSignatureFooter(doc, Math.max(y + 42, 232));

  // Include Full Day-by-Day Attendance Card on Page 2 when data is provided
  if (monthData) {
    doc.addPage();
    const cardStartY = drawHeaderAndWorkerBlock(
      doc,
      profile,
      year,
      monthIndex,
      'Monthly Attendance Register (Detail)',
    );
    const cardEndY = appendAttendanceTable(
      doc,
      cardStartY,
      year,
      monthIndex,
      monthData,
      summary,
      true,
    );
    const footerY = Math.max(cardEndY + 20, 266);
    if (footerY > 282) {
      doc.addPage();
      drawSignatureFooter(doc, 32);
    } else {
      drawSignatureFooter(doc, footerY);
    }
  }

  const monthSlug = getMonthName(monthIndex, 'en');
  const filename = `Salary-Slip-${sanitizeFilePart(profile.workerName)}-${monthSlug}-${year}.pdf`;
  const blob = download ? triggerPdfDownload(doc, filename) : doc.output('blob');
  return { filename, blob };
}

export async function trySharePdfFile(blob: Blob, filename: string, title: string): Promise<boolean> {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return false;
  }
  try {
    const file = new File([blob], filename, { type: 'application/pdf' });
    if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
      await navigator.share({ title, files: [file] });
      return true;
    }
  } catch {
    return false;
  }
  return false;
}
