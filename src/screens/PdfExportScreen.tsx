import { useState } from 'react';
import {
  Calculator,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileDown,
  ImageDown,
  Printer,
  Share2,
  X,
} from 'lucide-react';
import type {
  CalcSettings,
  Language,
  MonthAttendanceMap,
  MonthSummary,
  UserProfile,
} from '../types';
import { getMonthName, I18N, MONTHS_EN, MONTHS_HI } from '../lib/i18n';
import { formatINR } from '../lib/calculations';
import { exportSalarySlipPdf, trySharePdfFile } from '../lib/pdfExport';
import {
  downloadImageResult,
  generateReportImage,
  tryCopyImageToClipboard,
  tryShareImageFile,
  type GeneratedImageResult,
} from '../lib/imageExport';

interface PdfExportScreenProps {
  year: number;
  monthIndex: number;
  monthData: MonthAttendanceMap;
  summary: MonthSummary;
  profile: UserProfile;
  calcSettings: CalcSettings;
  lang: Language;
  onChangeMonthYear: (year: number, monthIndex: number) => void;
  onUpdateCalcSettings: (next: CalcSettings) => void;
}

const YEARS = [2023, 2024, 2025, 2026, 2027, 2028, 2029, 2030];

export function PdfExportScreen({
  year,
  monthIndex,
  monthData,
  summary,
  profile,
  calcSettings,
  lang,
  onChangeMonthYear,
  onUpdateCalcSettings,
}: PdfExportScreenProps) {
  const [feedback, setFeedback] = useState('');
  const [pdfBusy, setPdfBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState<GeneratedImageResult | null>(null);
  const t = I18N[lang];
  const months = lang === 'hi' ? MONTHS_HI : MONTHS_EN;

  const handlePrev = () => {
    if (monthIndex === 0) onChangeMonthYear(year - 1, 11);
    else onChangeMonthYear(year, monthIndex - 1);
  };

  const handleNext = () => {
    if (monthIndex === 11) onChangeMonthYear(year + 1, 0);
    else onChangeMonthYear(year, monthIndex + 1);
  };

  const showStatus = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(''), 5000);
  };

  const handleDownloadPdf = () => {
    setPdfBusy(true);
    try {
      const { filename } = exportSalarySlipPdf({
        year,
        monthIndex,
        monthData,
        summary,
        profile,
        calcSettings,
        lang,
      });
      showStatus(
        lang === 'hi' ? `PDF डाउनलोड हो गई: ${filename}` : `PDF downloaded: ${filename}`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'PDF generation failed.';
      showStatus(msg);
    } finally {
      setPdfBusy(false);
    }
  };

  const handleDownloadPhoto = async () => {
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
        mode: 'slip',
      });
      downloadImageResult(result);
      setPreviewPhoto(result);
      showStatus(
        lang === 'hi'
          ? `फोटो डाउनलोड हो गई: ${result.filename}`
          : `Photo saved: ${result.filename}`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Photo generation failed.';
      showStatus(msg);
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleSharePhoto = async (source: 'any' | 'whatsapp' = 'any') => {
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
        mode: 'slip',
      });
      const title = `${profile.workerName || 'Attendance'} - ${getMonthName(monthIndex, 'en')} ${year}`;
      const outcome = await tryShareImageFile(result.blob, result.filename, title);

      if (outcome === 'shared') {
        showStatus(
          lang === 'hi'
            ? 'फोटो सफलतापूर्वक शेयर की गई।'
            : 'Photo shared successfully.',
        );
        return;
      }
      if (outcome === 'cancelled') {
        return;
      }

      // Desktop / sandboxed iframe fallback: save & copy the real PNG photo for pasting into any app
      downloadImageResult(result);
      const copied = await tryCopyImageToClipboard(result.blob);
      setPreviewPhoto(result);
      const hint =
        source === 'whatsapp'
          ? 'WhatsApp, Telegram, Gmail'
          : lang === 'hi'
            ? 'किसी भी ऐप (WhatsApp, Telegram, Gmail, आदि)'
            : 'any app (WhatsApp, Telegram, Gmail, etc.)';
      if (copied) {
        showStatus(
          lang === 'hi'
            ? `फोटो डाउनलोड और कॉपी हो गई — ${hint} में सीधे Paste (Ctrl+V) या Attach करें।`
            : `Photo saved & copied — paste (Ctrl+V) or attach in ${hint}.`,
        );
      } else {
        showStatus(
          lang === 'hi'
            ? `फोटो डाउनलोड हो गई (${result.filename}) — इसे ${hint} में भेजें।`
            : `Photo saved (${result.filename}) — attach it in ${hint}.`,
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Photo sharing failed.';
      showStatus(msg);
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleCopyPhoto = async () => {
    setPhotoBusy(true);
    try {
      const result =
        previewPhoto ||
        (await generateReportImage({
          year,
          monthIndex,
          monthData,
          summary,
          profile,
          calcSettings,
          lang,
          mode: 'slip',
        }));
      setPreviewPhoto(result);
      const copied = await tryCopyImageToClipboard(result.blob);
      if (copied) {
        showStatus(
          lang === 'hi'
            ? 'फोटो कॉपी हो गई — WhatsApp, Telegram, Gmail या किसी भी ऐप में Paste करें।'
            : 'Photo copied — paste directly into WhatsApp, Telegram, Gmail, or any app.',
        );
      } else {
        downloadImageResult(result);
        showStatus(
          lang === 'hi'
            ? 'ब्राउज़र क्लिपबोर्ड फोटो सपोर्ट नहीं करता, इसलिए PNG डाउनलोड कर दी गई।'
            : 'Clipboard image copy unavailable here — PNG downloaded instead.',
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to copy photo.';
      showStatus(msg);
    } finally {
      setPhotoBusy(false);
    }
  };

  const handlePrint = () => {
    try {
      window.print();
    } catch {
      showStatus(
        lang === 'hi'
          ? 'इस डिवाइस पर प्रिंट उपलब्ध नहीं है — Download A4 PDF उपयोग करें।'
          : 'Print dialog is unavailable here — use Download A4 PDF instead.',
      );
    }
  };

  const handleSharePdf = async () => {
    setPdfBusy(true);
    try {
      const { blob, filename } = exportSalarySlipPdf({
        year,
        monthIndex,
        monthData,
        summary,
        profile,
        calcSettings,
        lang,
        download: false,
      });
      const sharedFile = await trySharePdfFile(
        blob,
        filename,
        `Attendance & Salary Report — ${getMonthName(monthIndex, 'en')} ${year}`,
      );
      if (sharedFile) {
        showStatus(lang === 'hi' ? 'PDF शेयर के लिए खुल गई।' : 'PDF opened for sharing.');
        return;
      }
      // Fallback: trigger real download so user can attach to any app
      exportSalarySlipPdf({
        year,
        monthIndex,
        monthData,
        summary,
        profile,
        calcSettings,
        lang,
        download: true,
      });
      showStatus(
        lang === 'hi'
          ? `PDF डाउनलोड हो गई (${filename}) — इसे किसी भी ऐप में शेयर करें।`
          : `PDF downloaded (${filename}) — attach it in any app.`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to share PDF.';
      showStatus(msg);
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Month & Year Selector */}
      <section
        aria-label="Month and Year Selector"
        className="no-print flex items-center justify-between gap-2 p-2.5 sm:p-3 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
      >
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
      </section>

      {/* Printable Monthly Summary & Salary Calculation Card */}
      <article className="print-card rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant overflow-hidden">
        <header className="p-5 bg-light-surface-container-low dark:bg-dark-surface-container-high border-b border-light-outline-variant dark:border-dark-outline-variant text-center">
          <h2 className="font-headline text-xl font-bold text-light-primary dark:text-dark-primary">
            {profile.companyName}
          </h2>
          <p className="font-body text-xs sm:text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
            {profile.companyAddress}
          </p>
        </header>

        <section
          aria-label="Worker Summary"
          className="px-5 py-4 border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-3"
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
            <p className="font-label text-sm font-semibold text-light-primary dark:text-dark-primary tabular-nums">
              {getMonthName(monthIndex, lang)} {year}
            </p>
            <p className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {t.salarySlipSubtitle}
            </p>
          </div>
        </section>

        {/* Attendance Totals Overview */}
        <section
          aria-label="Attendance Totals"
          className="p-5 border-b border-light-outline-variant dark:border-dark-outline-variant grid grid-cols-3 sm:grid-cols-6 gap-4"
        >
          <div>
            <span className="font-label text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {t.totalPresent}
            </span>
            <p className="font-headline text-xl font-bold text-present tabular-nums mt-0.5">
              {summary.present}
            </p>
          </div>
          <div>
            <span className="font-label text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {t.totalAbsent}
            </span>
            <p className="font-headline text-xl font-bold text-light-error dark:text-dark-error tabular-nums mt-0.5">
              {summary.absent}
            </p>
          </div>
          <div>
            <span className="font-label text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {t.halfDays}
            </span>
            <p className="font-headline text-xl font-bold text-half-day tabular-nums mt-0.5">
              {summary.halfDays}
            </p>
          </div>
          <div>
            <span className="font-label text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {t.paidDays}
            </span>
            <p className="font-headline text-xl font-bold text-light-primary dark:text-dark-primary tabular-nums mt-0.5">
              {summary.paidDays.toFixed(1)}
            </p>
          </div>
          <div>
            <span className="font-label text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {t.totalAllTime}
            </span>
            <p className="font-headline text-xl font-bold text-light-on-surface dark:text-dark-on-surface tabular-nums mt-0.5">
              {summary.totalHours.toFixed(1)}
            </p>
          </div>
          <div>
            <span className="font-label text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {t.totalDeduction}
            </span>
            <p className="font-headline text-xl font-bold text-light-on-surface dark:text-dark-on-surface tabular-nums mt-0.5">
              {formatINR(summary.totalDeduction)}
            </p>
          </div>
        </section>

        {/* Salary Calculation Inputs + Live Breakdown */}
        <section aria-label={t.salaryCalc} className="p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-headline text-base font-bold text-light-on-surface dark:text-dark-on-surface">
              {t.salaryCalc}
            </h3>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary font-label text-xs font-semibold">
              <Calculator className="w-3.5 h-3.5" />
              <span>{t.autoSynced}</span>
            </span>
          </div>

          <div className="no-print grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                1. Day Rate (₹)
              </span>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                value={calcSettings.dayRate}
                onChange={(e) =>
                  onUpdateCalcSettings({
                    ...calcSettings,
                    dayRate: Math.max(0, parseFloat(e.target.value) || 0),
                  })
                }
                className="min-h-[42px] px-3 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low font-mono text-sm tabular-nums text-light-on-surface dark:text-dark-on-surface"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                2. All Time Rate (₹/hr)
              </span>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                value={calcSettings.allTimeRate}
                onChange={(e) =>
                  onUpdateCalcSettings({
                    ...calcSettings,
                    allTimeRate: Math.max(0, parseFloat(e.target.value) || 0),
                  })
                }
                className="min-h-[42px] px-3 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low font-mono text-sm tabular-nums text-light-on-surface dark:text-dark-on-surface"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Std Working Hrs/Day
              </span>
              <input
                type="number"
                inputMode="decimal"
                min="1"
                value={calcSettings.stdHrs}
                onChange={(e) =>
                  onUpdateCalcSettings({
                    ...calcSettings,
                    stdHrs: Math.max(1, parseFloat(e.target.value) || 9),
                  })
                }
                className="min-h-[42px] px-3 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low font-mono text-sm tabular-nums text-light-on-surface dark:text-dark-on-surface"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                All Time Mode
              </span>
              <select
                value={calcSettings.mode}
                onChange={(e) =>
                  onUpdateCalcSettings({
                    ...calcSettings,
                    mode: e.target.value === 'extra' ? 'extra' : 'all',
                  })
                }
                className="min-h-[42px] px-3 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low font-body text-sm text-light-on-surface dark:text-dark-on-surface"
              >
                <option value="all">All Entered Hours</option>
                <option value="extra">Extra Hrs (&gt; Std)</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-high">
            <div>
              <span className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                3. Total Paid Days
              </span>
              <p className="font-headline text-lg font-bold text-light-on-surface dark:text-dark-on-surface tabular-nums mt-0.5">
                {summary.paidDays.toFixed(1)}
              </p>
            </div>
            <div>
              <span className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                4. Eligible Hours
              </span>
              <p className="font-headline text-lg font-bold text-light-on-surface dark:text-dark-on-surface tabular-nums mt-0.5">
                {summary.eligibleHours.toFixed(1)} hrs
              </p>
            </div>
            <div>
              <span className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                5. Total Salary
              </span>
              <p className="font-headline text-lg font-bold text-light-on-surface dark:text-dark-on-surface tabular-nums mt-0.5">
                {formatINR(summary.totalSalary)}
              </p>
            </div>
            <div>
              <span className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                6. Total उपादेयता
              </span>
              <p className="font-headline text-lg font-bold text-light-error dark:text-dark-error tabular-nums mt-0.5">
                -{formatINR(summary.totalDeduction)}
              </p>
            </div>

            <div className="col-span-2 sm:col-span-4 pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between">
              <span className="font-headline text-base font-bold text-light-primary dark:text-dark-primary">
                7. Net Salary
              </span>
              <p className="font-headline text-3xl font-bold text-light-primary dark:text-dark-primary tabular-nums">
                {formatINR(summary.netSalary)}
              </p>
            </div>
          </div>

          <div className="print-only-block pt-6 mt-2 border-t border-light-outline-variant">
            <div className="grid grid-cols-2 gap-8 pt-6 text-xs text-light-on-surface-variant">
              <div className="border-t border-light-outline pt-1.5">{t.workerSignature}</div>
              <div className="border-t border-light-outline pt-1.5">{t.authorizedSignature}</div>
            </div>
          </div>
        </section>
      </article>

      {/* PDF & Sharing Actions */}
      <section aria-label="PDF and Share Actions" className="no-print flex flex-col gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2.5">
          <button
            type="button"
            disabled={pdfBusy}
            onClick={handleDownloadPdf}
            className="inline-flex items-center justify-center gap-2 min-h-[46px] w-full px-5 rounded-xl bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-sm font-semibold hover:opacity-95 disabled:opacity-60"
          >
            <FileDown className="w-5 h-5" />
            <span>{pdfBusy ? 'Generating PDF...' : lang === 'hi' ? 'A4 PDF डाउनलोड करें' : 'Download A4 PDF'}</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center justify-center gap-2 min-h-[46px] px-4 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-sm font-semibold whitespace-nowrap hover:border-light-primary dark:hover:border-dark-primary"
          >
            <Printer className="w-4 h-4" />
            <span>{lang === 'hi' ? 'प्रिंट A4' : 'Print A4'}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <button
            type="button"
            disabled={photoBusy}
            onClick={() => void handleSharePhoto('any')}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-xl border border-present bg-present-container text-on-present-container font-label text-xs font-semibold hover:opacity-90 disabled:opacity-60"
          >
            <Share2 className="w-4 h-4 shrink-0" />
            <span>{photoBusy ? '...' : lang === 'hi' ? 'फोटो शेयर (सभी ऐप)' : 'Share Photo'}</span>
          </button>
          <button
            type="button"
            disabled={photoBusy}
            onClick={() => void handleCopyPhoto()}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-xs font-semibold hover:border-light-primary dark:hover:border-dark-primary disabled:opacity-60"
          >
            <Copy className="w-4 h-4 shrink-0" />
            <span>{lang === 'hi' ? 'फोटो कॉपी' : 'Copy Photo'}</span>
          </button>
          <button
            type="button"
            disabled={photoBusy}
            onClick={() => void handleDownloadPhoto()}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-xs font-semibold hover:border-light-primary dark:hover:border-dark-primary disabled:opacity-60"
          >
            <ImageDown className="w-4 h-4 shrink-0" />
            <span>{lang === 'hi' ? 'फोटो सेव (PNG)' : 'Save PNG'}</span>
          </button>
          <button
            type="button"
            disabled={pdfBusy}
            onClick={() => void handleSharePdf()}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-xs font-semibold hover:border-light-primary dark:hover:border-dark-primary disabled:opacity-60"
          >
            <FileDown className="w-4 h-4 shrink-0" />
            <span>{lang === 'hi' ? 'PDF शेयर' : 'Share PDF'}</span>
          </button>
        </div>

        <p className="font-body text-[11px] text-center text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {lang === 'hi'
            ? 'मोबाइल पर Share Photo दबाकर WhatsApp, Telegram, Gmail, Drive, Instagram या किसी भी ऐप पर सीधे फोटो भेजें।'
            : 'On mobile, Share Photo opens the system share sheet for WhatsApp, Telegram, Gmail, Drive, Instagram, or any app.'}
        </p>

        {feedback && (
          <p
            role="status"
            className="inline-flex items-center justify-center gap-1.5 font-body text-xs text-present text-center"
          >
            <Check className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </p>
        )}

        {previewPhoto && (
          <section
            aria-label="Generated Photo Preview"
            className="rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container p-3 flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-label text-xs font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                  {previewPhoto.filename}
                </p>
                <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {lang === 'hi'
                    ? 'यह असली HD फोटो तैयार है — इसे किसी भी ऐप पर Photo के रूप में भेजें।'
                    : 'HD PNG photo ready — share, copy, or attach it on any platform.'}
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
              alt={`${profile.workerName} ${getMonthName(monthIndex, 'en')} ${year} Attendance & Salary Photo`}
              className="w-full h-auto rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={photoBusy}
                onClick={() => void handleCopyPhoto()}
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
      </section>
    </div>
  );
}
