import { useState } from 'react';
import { Check, ExternalLink, Share2, X } from 'lucide-react';
import type { Language } from '../types';
import { I18N } from '../lib/i18n';

interface ShareModalProps {
  open: boolean;
  lang: Language;
  onClose: () => void;
}

export function ShareModal({ open, lang, onClose }: ShareModalProps) {
  const [copied, setCopied] = useState(false);
  const t = I18N[lang];

  if (!open) return null;

  const handleShare = async () => {
    const shareUrl = 'https://Kgshanker.page.link/1Crm';
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Self Attendance Pro',
          text: 'Manage daily attendance, overtime hours, salary & A4 PDF cards.',
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to clipboard copy if user dismissed or unavailable
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-light-inverse-surface/60 dark:bg-black/70 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-light-surface-container-lowest dark:bg-dark-surface-container p-6 border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-4 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <h3
            id="share-modal-title"
            className="font-headline text-lg font-bold text-light-on-surface dark:text-dark-on-surface"
          >
            {t.shareTitle}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col gap-2.5">
          <a
            href="https://Kgshanker.page.link/1Crm"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between min-h-[46px] px-4 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-label text-sm font-semibold hover:border-light-primary dark:hover:border-dark-primary"
          >
            <span>Instagram</span>
            <ExternalLink className="w-4 h-4 opacity-75" />
          </a>

          <a
            href="https://yt.openinapp.co/exl2r"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between min-h-[46px] px-4 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-label text-sm font-semibold hover:border-light-primary dark:hover:border-dark-primary"
          >
            <span>YouTube Channel</span>
            <ExternalLink className="w-4 h-4 opacity-75" />
          </a>

          <button
            type="button"
            onClick={handleShare}
            className="flex items-center justify-center gap-2 min-h-[46px] px-4 rounded-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-sm font-semibold hover:opacity-95"
          >
            {copied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
            <span>{copied ? t.linkCopied : t.shareAppLink}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
