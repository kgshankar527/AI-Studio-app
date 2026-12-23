import { useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Copy, Eye, EyeOff, FileDown, ImageDown, Share2, X } from 'lucide-react';
import type {
  AttendanceRow,
  AttendanceStatus,
  CalcSettings,
  Language,
  MonthAttendanceMap,
  MonthSummary,
  UserProfile,
} from '../types';
import { getMonthName, I18N, MONTHS_EN, MONTHS_HI } from '../lib/i18n';
import { daysInMonth, formatINR } from '../lib/calculations';
import { exportAttendanceCardPdf } from '../lib/pdfExport';
import {
  downloadImageResult,
  generateReportImage,
  tryCopyImageToClipboard,
  tryShareImageFile,
  type GeneratedImageResult,
} from '../lib/imageExport';

interface AttendanceCardScreenProps {
  year: number;
  monthIndex: number;
  monthData: MonthAttendanceMap;
  summary: MonthSummary;
  profile: UserProfile;
  calcSettings: CalcSettings;
  lang: Language;
  onChangeMonthYear: (year: number, monthIndex: number) => void;
  onUpdateRow: (day: number, next: AttendanceRow) => void;
}

const YEARS = [2023, 2024, 2025, 2026, 2027, 2028, 2029, 2030];

function statusSelectStyle(status: AttendanceStatus): string {
  const base =
    'w-16 min-h-[38px] px-2 rounded-lg border font-label text-xs font-semibold cursor-pointer focus:outline-none focus:ring-2 focus:ring-light-primary/40 ';
  if (status === 'P') {
    return `${base}bg-present-container text-on-present-container border-present`;
  }
  if (status === 'A') {
    return `${base}bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container border-light-error dark:border-dark-error`;
  }
  if (status === 'H') {
    return `${base}bg-half-day-container text-on-half-day-container border-half-day`;
  }
  return `${base}bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-outline-variant`;
}

export function AttendanceCardScreen({
  year,
  monthIndex,
  monthData,
  summary,
  profile,
  calcSettings,
  lang,
  onChangeMonthYear,
  onUpdateRow,
}: AttendanceCardScreenProps) {
  const [showTotals, setShowTotals] = useState(false);
  const [pdfNotice, setPdfNotice] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState<GeneratedImageResult | null>(null);
  const t = I18N[lang];
  const months = lang === 'hi' ? MONTHS_HI : MONTHS_EN;
  const totalDays = daysInMonth(year, monthIndex);

  const showNotice = (msg: string) => {
    setPdfNotice(msg);
    window.setTimeout(() => setPdfNotice(''), 4500);
  };

  const handleDownloadCardPdf = () => {
    try {
      const { filename } = exportAttendanceCardPdf({
        year,
        monthIndex,
        monthData,
        summary,
        profile,
        includeTotals: true,
      });
      showNotice(lang === 'hi' ? `PDF डाउनलोड हो गई: ${filename}` : `Downloaded: ${filename}`);
    } catch {
      showNotice(lang === 'hi' ? 'PDF बनाने में समस्या आई।' : 'Unable to generate PDF.');
    }
  };

  const handleShareCardPhoto = async () => {
    setPhotoBusy(true);
    try {
      const result = await generateReportImage({
        year,
        monthIndex,
        monthData,
        summary,
        profile,
        calcSettings,
        lang,
        mode: 'card',
      });
      const outcome = await tryShareImageFile(
        result.blob,
        result.filename,
        `${profile.workerName || 'Worker'} - ${getMonthName(monthIndex, 'en')} ${year}`,
      );
      if (outcome === 'shared') {
        showNotice(lang === 'hi' ? 'फोटो शेयर के लिए खुल गई।' : 'Photo opened for sharing.');
        return;
      }
      if (outcome === 'cancelled') return;

      downloadImageResult(result);
      const copied = await tryCopyImageToClipboard(result.blob);
      setPreviewPhoto(result);
      showNotice(
        copied
          ? lang === 'hi'
            ? 'फोटो डाउनलोड और कॉपी हो गई — किसी भी ऐप (WhatsApp, Telegram, Gmail) में Paste करें।'
            : 'Photo saved & copied — paste into WhatsApp, Telegram, Gmail, or any app.'
          : lang === 'hi'
            ? `फोटो डाउनलोड हो गई (${result.filename}) — इसे किसी भी ऐप पर शेयर करें।`
            : `Photo saved (${result.filename}) — attach it in any app.`,
      );
    } catch {
      showNotice(lang === 'hi' ? 'फोटो बनाने में समस्या आई।' : 'Unable to generate photo.');
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleCopyCardPhoto = async () => {
    if (!previewPhoto) return;
    const copied = await tryCopyImageToClipboard(previewPhoto.blob);
    if (copied) {
      showNotice(
        lang === 'hi'
          ? 'फोटो कॉपी हो गई — किसी भी ऐप में Paste करें।'
          : 'Photo copied — paste into any app.',
      );
    } else {
      downloadImageResult(previewPhoto);
      showNotice(
        lang === 'hi'
          ? 'क्लिपबोर्ड सपोर्ट नहीं है, इसलिए PNG डाउनलोड हो गई।'
          : 'Clipboard copy unavailable — PNG downloaded.',
      );
    }
  };

  const handlePrev = () => {
    if (monthIndex === 0) onChangeMonthYear(year - 1, 11);
    else onChangeMonthYear(year, monthIndex - 1);
  };

  const handleNext = () => {
    if (monthIndex === 11) onChangeMonthYear(year + 1, 0);
    else onChangeMonthYear(year, monthIndex + 1);
  };

  const getRow = (d: number): AttendanceRow =>
    monthData[d] || { status: '', hours: '', deduction: '', signature: '' };

  return (
    <div className="flex flex-col gap-4">
      {/* Month & Year Selector */}
      <section
        aria-label="Month and Year Selector"
        className="no-print flex flex-wrap items-center justify-between gap-2 p-2.5 sm:p-3 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
      >
        <div className="flex items-center gap-2 flex-1 justify-between sm:justify-start">
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous month"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant shrink-0 hover:border-light-primary dark:hover:border-dark-primary"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2">
            <select
              aria-label="Select Month"
              value={monthIndex}
              onChange={(e) => onChangeMonthYear(year, Number(e.target.value))}
              className="min-h-[40px] rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface font-label text-sm font-semibold px-3"
            >
              {months.map((m, idx) => (
                <option key={m} value={idx}>
                  {m}
                </option>
              ))}
            </select>

            <select
              aria-label="Select Year"
              value={year}
              onChange={(e) => onChangeMonthYear(Number(e.target.value), monthIndex)}
              className="min-h-[40px] rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface font-mono text-sm font-medium px-3 tabular-nums"
            >
              {YEARS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleNext}
            aria-label="Next month"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant shrink-0 hover:border-light-primary dark:hover:border-dark-primary"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={photoBusy}
            onClick={() => void handleShareCardPhoto()}
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-lg border border-present bg-present-container text-on-present-container font-label text-xs font-semibold whitespace-nowrap hover:opacity-90 disabled:opacity-60"
          >
            <Share2 className="w-4 h-4" />
            <span>{photoBusy ? '...' : lang === 'hi' ? 'फोटो शेयर' : 'Share Photo'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadCardPdf}
            className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 rounded-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-xs font-semibold whitespace-nowrap shrink-0 hover:opacity-95"
          >
            <FileDown className="w-4 h-4" />
            <span>{lang === 'hi' ? 'A4 PDF डाउनलोड' : 'Download A4 PDF'}</span>
          </button>
        </div>
      </section>

      {pdfNotice && (
        <p
          role="status"
          className="no-print inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-present-container text-on-present-container font-body text-xs"
        >
          <Check className="w-4 h-4 shrink-0" />
          <span className="truncate">{pdfNotice}</span>
        </p>
      )}

      {previewPhoto && (
        <section
          aria-label="Attendance Card Photo Preview"
          className="no-print rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container p-3 flex flex-col gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="font-label text-xs font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                {previewPhoto.filename}
              </p>
              <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {lang === 'hi'
                  ? 'यह HD फोटो तैयार है — इसे WhatsApp, Telegram, Gmail या किसी भी ऐप पर भेजें।'
                  : 'HD PNG ready — share, copy, or attach on any platform.'}
              </p>
            </div>
            <button
              type="button"
              aria-label="Close photo preview"
              onClick={() => setPreviewPhoto(null)}
              className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <img
            src={previewPhoto.dataUrl}
            alt={`${profile.workerName} ${getMonthName(monthIndex, 'en')} ${year} Attendance Card Photo`}
            className="w-full h-auto rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-white"
          />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => void handleCopyCardPhoto()}
              className="inline-flex items-center justify-center gap-2 min-h-[40px] rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-label text-xs font-semibold"
            >
              <Copy className="w-4 h-4" />
              <span>{lang === 'hi' ? 'फोटो कॉपी करें' : 'Copy Photo'}</span>
            </button>
            <button
              type="button"
              onClick={() => downloadImageResult(previewPhoto)}
              className="inline-flex items-center justify-center gap-2 min-h-[40px] rounded-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-xs font-semibold"
            >
              <ImageDown className="w-4 h-4" />
              <span>{lang === 'hi' ? 'PNG डाउनलोड' : 'Download PNG'}</span>
            </button>
          </div>
        </section>
      )}

      {/* Printable A4 Single Worker Attendance Card */}
      <article className="print-card rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant overflow-hidden">
        {/* Company Header */}
        <header className="p-4 sm:p-5 bg-light-surface-container-low dark:bg-dark-surface-container-high border-b border-light-outline-variant dark:border-dark-outline-variant text-center">
          <h2 className="font-headline text-xl font-bold text-light-primary dark:text-dark-primary">
            {profile.companyName}
          </h2>
          <p className="font-body text-xs sm:text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
            {profile.companyAddress}
          </p>
        </header>

        {/* Worker Details */}
        <section
          aria-label="Worker Details"
          className="px-4 sm:px-6 py-3.5 border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <p className="font-headline text-base font-bold text-light-on-surface dark:text-dark-on-surface truncate">
              {profile.workerName}
            </p>
            <p className="font-mono text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {profile.workerId}
            </p>
          </div>
          <div className="text-right shrink-0">
            <p className="font-label text-sm font-semibold text-light-primary dark:text-dark-primary">
              {getMonthName(monthIndex, lang)}
            </p>
            <p className="font-mono text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {year}
            </p>
          </div>
        </section>

        {/* Day-by-Day Attendance Table */}
        <div className="w-full overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead className="bg-light-surface-container-low dark:bg-dark-surface-container-high border-b border-light-outline-variant dark:border-dark-outline-variant">
              <tr>
                <th scope="col" className="px-2 sm:px-3 py-2.5 font-label text-xs font-semibold text-light-on-surface dark:text-dark-on-surface text-center">
                  Date
                </th>
                <th scope="col" className="px-2 sm:px-3 py-2.5 font-label text-xs font-semibold text-light-on-surface dark:text-dark-on-surface text-center">
                  P/A
                </th>
                <th scope="col" className="px-2 sm:px-3 py-2.5 font-label text-xs font-semibold text-light-on-surface dark:text-dark-on-surface text-right">
                  All Time
                </th>
                <th scope="col" className="px-2 sm:px-3 py-2.5 font-label text-xs font-semibold text-light-on-surface dark:text-dark-on-surface text-right">
                  उपादेयता
                </th>
                <th scope="col" className="px-2 sm:px-3 py-2.5 font-label text-xs font-semibold text-light-on-surface dark:text-dark-on-surface text-center">
                  Signature
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60">
              {Array.from({ length: totalDays }, (_, idx) => {
                const day = idx + 1;
                const row = getRow(day);
                return (
                  <tr
                    key={day}
                    className="hover:bg-light-surface-container-low/50 dark:hover:bg-dark-surface-container-high/40"
                  >
                    <td className="px-2 sm:px-3 py-1.5 font-mono text-xs sm:text-sm font-medium text-center tabular-nums text-light-on-surface dark:text-dark-on-surface">
                      {String(day).padStart(2, '0')}
                    </td>

                    <td className="px-1.5 sm:px-3 py-1.5 text-center">
                      <select
                        aria-label={`Attendance status for day ${day}`}
                        value={row.status}
                        onChange={(e) =>
                          onUpdateRow(day, { ...row, status: e.target.value as AttendanceStatus })
                        }
                        className={statusSelectStyle(row.status)}
                      >
                        <option value="">—</option>
                        <option value="P">P</option>
                        <option value="A">A</option>
                        <option value="H">½</option>
                      </select>
                    </td>

                    <td className="px-1.5 sm:px-3 py-1.5 text-right">
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        inputMode="decimal"
                        value={row.hours}
                        aria-label={`All Time hours for day ${day}`}
                        onChange={(e) => onUpdateRow(day, { ...row, hours: e.target.value })}
                        placeholder="0"
                        className="w-16 sm:w-20 min-h-[38px] px-2 text-right rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low font-mono text-xs sm:text-sm tabular-nums text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary/40"
                      />
                    </td>

                    <td className="px-1.5 sm:px-3 py-1.5 text-right">
                      <input
                        type="number"
                        min="0"
                        inputMode="numeric"
                        value={row.deduction}
                        aria-label={`Deduction for day ${day}`}
                        onChange={(e) => onUpdateRow(day, { ...row, deduction: e.target.value })}
                        placeholder="0"
                        className="w-16 sm:w-24 min-h-[38px] px-2 text-right rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low font-mono text-xs sm:text-sm tabular-nums text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary/40"
                      />
                    </td>

                    <td className="px-1.5 sm:px-3 py-1.5 text-center">
                      <input
                        type="text"
                        value={row.signature}
                        aria-label={`Signature for day ${day}`}
                        onChange={(e) => onUpdateRow(day, { ...row, signature: e.target.value })}
                        className="w-20 sm:w-28 min-h-[38px] px-2 text-center rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low font-body text-xs sm:text-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary/40"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Collapsible Summary & Net Salary Section */}
        <section
          aria-label="Monthly Summary and Net Salary"
          className="border-t border-light-outline-variant dark:border-dark-outline-variant p-4 sm:p-5 flex flex-col gap-3"
        >
          <div className="no-print flex items-center justify-between gap-2">
            <span className="font-headline text-base font-bold text-light-on-surface dark:text-dark-on-surface">
              {t.summaryAndSalary}
            </span>
            <button
              type="button"
              aria-expanded={showTotals}
              onClick={() => setShowTotals((prev) => !prev)}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary font-label text-xs font-semibold whitespace-nowrap"
            >
              {showTotals ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              <span>{showTotals ? t.hideSummary : t.showSummary}</span>
            </button>
          </div>

          <div
            className={`${showTotals ? 'grid' : 'hidden print:grid'} grid-cols-3 gap-3 p-4 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-high`}
          >
            <div>
              <span className="font-label text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t.totalPresent}
              </span>
              <p className="font-headline text-lg font-bold text-present tabular-nums">
                {summary.present}
              </p>
            </div>
            <div>
              <span className="font-label text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t.totalAbsent}
              </span>
              <p className="font-headline text-lg font-bold text-light-error dark:text-dark-error tabular-nums">
                {summary.absent}
              </p>
            </div>
            <div>
              <span className="font-label text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t.halfDays}
              </span>
              <p className="font-headline text-lg font-bold text-half-day tabular-nums">
                {summary.halfDays}
              </p>
            </div>
            <div>
              <span className="font-label text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t.paidDays}
              </span>
              <p className="font-headline text-lg font-bold text-light-primary dark:text-dark-primary tabular-nums">
                {summary.paidDays.toFixed(1)}
              </p>
            </div>
            <div>
              <span className="font-label text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t.totalAllTime}
              </span>
              <p className="font-headline text-lg font-bold text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {summary.totalHours.toFixed(1)}
              </p>
            </div>
            <div>
              <span className="font-label text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t.totalDeduction}
              </span>
              <p className="font-headline text-lg font-bold text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {formatINR(summary.totalDeduction)}
              </p>
            </div>

            <div className="col-span-3 pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between">
              <span className="font-headline text-base font-bold text-light-primary dark:text-dark-primary">
                {t.netSalaryPlain}
              </span>
              <p className="font-headline text-2xl font-bold text-light-primary dark:text-dark-primary tabular-nums">
                {formatINR(summary.netSalary)}
              </p>
            </div>
          </div>
        </section>

        {/* Signatures Footer */}
        <footer className="p-4 sm:p-6 border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-5">
          <div className="grid grid-cols-2 gap-6 pt-6">
            <div className="border-t border-light-outline dark:border-dark-outline pt-1.5">
              <p className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t.workerSignature}
              </p>
            </div>
            <div className="border-t border-light-outline dark:border-dark-outline pt-1.5">
              <p className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t.authorizedSignature}
              </p>
            </div>
          </div>
          <p className="font-mono text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            Date: ____ / ____ / 20____
          </p>
        </footer>
      </article>
    </div>
  );
}
