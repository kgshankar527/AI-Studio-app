import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { CheckCircle2, Trash2, Upload, User } from 'lucide-react';
import type { Language, UserProfile } from '../types';

interface ProfileSetupScreenProps {
  profile: UserProfile;
  lang: Language;
  onSaveProfile: (next: UserProfile) => void;
}

function resizeImageToDataUrl(file: File, maxSize = 240): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('Could not process image.'));
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
      URL.revokeObjectURL(url);
      resolve(dataUrl);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not load selected image.'));
    };
    img.src = url;
  });
}

export function ProfileSetupScreen({
  profile,
  lang,
  onSaveProfile,
}: ProfileSetupScreenProps) {
  const [form, setForm] = useState<UserProfile>(profile);
  const [saved, setSaved] = useState(false);
  const [photoError, setPhotoError] = useState('');

  useEffect(() => {
    setForm(profile);
  }, [profile]);

  const handlePhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setPhotoError('Please choose a valid image file.');
      return;
    }
    setPhotoError('');
    try {
      const resized = await resizeImageToDataUrl(file, 240);
      if (resized.length > 240000) {
        setPhotoError('Image is too large after compression. Please pick a smaller image.');
        return;
      }
      setForm((prev) => ({ ...prev, photoDataUrl: resized }));
      setSaved(false);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Unable to load image.');
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSaveProfile({
      companyName: form.companyName.trim(),
      companyAddress: form.companyAddress.trim(),
      workerName: form.workerName.trim(),
      workerId: form.workerId.trim(),
      workerAddress: form.workerAddress.trim(),
      mobile: form.mobile.trim(),
      photoDataUrl: form.photoDataUrl,
    });
    setSaved(true);
    window.setTimeout(() => setSaved(false), 3500);
  };

  return (
    <div className="flex flex-col gap-5 max-w-2xl">
      <section
        aria-label="Profile Photo"
        className="flex items-center gap-4 p-4 sm:p-5 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
      >
        <div className="w-16 h-16 rounded-full bg-light-primary-container text-light-on-primary-container flex items-center justify-center shrink-0 overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant">
          {form.photoDataUrl ? (
            <img
              src={form.photoDataUrl}
              alt={form.workerName || 'Worker profile photo'}
              className="w-full h-full object-cover"
            />
          ) : (
            <User className="w-7 h-7" />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <h2 className="font-label text-sm font-semibold text-light-on-surface dark:text-dark-on-surface">
            Profile Photo (Optional)
          </h2>
          <p className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Resized automatically for fast cloud sync
          </p>
          <div className="flex flex-wrap items-center gap-3 mt-2">
            <label className="inline-flex items-center gap-1.5 font-label text-xs font-semibold text-light-primary dark:text-dark-primary cursor-pointer hover:underline">
              <Upload className="w-3.5 h-3.5" />
              <span>Choose Photo</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => void handlePhotoChange(e)}
                className="sr-only"
              />
            </label>
            {form.photoDataUrl && (
              <button
                type="button"
                onClick={() => {
                  setForm((prev) => ({ ...prev, photoDataUrl: '' }));
                  setSaved(false);
                }}
                className="inline-flex items-center gap-1 font-label text-xs font-semibold text-light-error dark:text-dark-error hover:underline"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove</span>
              </button>
            )}
          </div>
          {photoError && (
            <p className="font-body text-xs text-light-error dark:text-dark-error mt-1">
              {photoError}
            </p>
          )}
        </div>
      </section>

      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-4 p-5 sm:p-6 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
      >
        <h2 className="font-headline text-base font-bold text-light-primary dark:text-dark-primary">
          Company Information
        </h2>

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-xs font-semibold text-light-on-surface dark:text-dark-on-surface">
            Company Name
          </span>
          <input
            type="text"
            required
            maxLength={120}
            value={form.companyName}
            onChange={(e) => setForm((prev) => ({ ...prev, companyName: e.target.value }))}
            placeholder="Shankar Infra Works"
            className="min-h-[44px] px-3.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface font-body text-sm"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-xs font-semibold text-light-on-surface dark:text-dark-on-surface">
            Company Address
          </span>
          <input
            type="text"
            required
            maxLength={260}
            value={form.companyAddress}
            onChange={(e) => setForm((prev) => ({ ...prev, companyAddress: e.target.value }))}
            placeholder="Plot 42, Sector 18 Industrial Area, Gurugram"
            className="min-h-[44px] px-3.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface font-body text-sm"
          />
        </label>

        <h2 className="font-headline text-base font-bold text-light-primary dark:text-dark-primary pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant">
          Worker Information
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-xs font-semibold text-light-on-surface dark:text-dark-on-surface">
              Worker Name
            </span>
            <input
              type="text"
              required
              maxLength={120}
              value={form.workerName}
              onChange={(e) => setForm((prev) => ({ ...prev, workerName: e.target.value }))}
              placeholder="Rajesh Kumar Sharma"
              className="min-h-[44px] px-3.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface font-body text-sm"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-xs font-semibold text-light-on-surface dark:text-dark-on-surface">
              Worker ID
            </span>
            <input
              type="text"
              required
              maxLength={64}
              value={form.workerId}
              onChange={(e) => setForm((prev) => ({ ...prev, workerId: e.target.value }))}
              placeholder="WK-1042"
              className="min-h-[44px] px-3.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface font-mono text-sm"
            />
          </label>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-xs font-semibold text-light-on-surface dark:text-dark-on-surface">
            Worker Address
          </span>
          <input
            type="text"
            required
            maxLength={260}
            value={form.workerAddress}
            onChange={(e) => setForm((prev) => ({ ...prev, workerAddress: e.target.value }))}
            placeholder="H.No. 118, Near Main Chowk, Rewari"
            className="min-h-[44px] px-3.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface font-body text-sm"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-xs font-semibold text-light-on-surface dark:text-dark-on-surface">
            Mobile Number (Optional)
          </span>
          <input
            type="tel"
            inputMode="tel"
            maxLength={32}
            value={form.mobile}
            onChange={(e) => setForm((prev) => ({ ...prev, mobile: e.target.value }))}
            placeholder="+91 98765 43210"
            className="min-h-[44px] px-3.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface font-mono text-sm"
          />
        </label>

        {saved && (
          <p
            role="status"
            className="flex items-center gap-2 p-3 rounded-lg bg-present-container text-on-present-container font-body text-xs font-medium"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              {lang === 'hi'
                ? 'प्रोफ़ाइल डिवाइस और फायरबेस क्लाउड में सेव हो गई।'
                : 'Profile saved to device & synced to Firebase Cloud.'}
            </span>
          </p>
        )}

        <button
          type="submit"
          className="inline-flex items-center justify-center min-h-[46px] w-full px-6 rounded-xl bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-sm font-semibold hover:opacity-95 mt-1"
        >
          {lang === 'hi' ? 'प्रोफ़ाइल सेव करें' : 'Save Profile'}
        </button>
      </form>
    </div>
  );
}
