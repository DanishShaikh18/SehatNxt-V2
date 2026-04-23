import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import sehatLogo from '../../assets/public/sehatnxtt_icon.png';

const APK_URL = 'https://expo.dev/artifacts/eas/jm4rd4XgBMwRe1QWPbnYZz.apk';
// Versioned key so refined banner appears again for users who dismissed older design.
const DISMISS_KEY = 'sehatnxt_app_install_banner_dismissed_v3';

export default function AppInstallBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const dismissed = localStorage.getItem(DISMISS_KEY) === '1';
      setVisible(!dismissed);
    } catch {
      setVisible(true);
    }
  }, []);

  if (!visible) return null;

  return (
    <div className="sticky top-0 z-50 border-b border-white/10 bg-[#11254d] px-3 py-2.5 text-white shadow-sm">
      <div className="mx-auto flex w-full max-w-7xl items-center gap-3">
        <img src={sehatLogo} alt="Sehat Nxt" className="h-9 w-9 rounded-lg object-contain bg-white/10 p-1" />
        <p className="min-w-0 flex-1 truncate text-sm font-semibold md:text-[15px]">
          Experience 2x Faster Booking — Get the App
        </p>
        <a
          href={APK_URL}
          target="_blank"
          rel="noreferrer"
          className="rounded-xl bg-white px-4 py-2 text-xs font-black uppercase tracking-wide text-[#11254d] hover:bg-blue-50"
        >
          INSTALL APP
        </a>
        <button
          type="button"
          onClick={() => {
            localStorage.setItem(DISMISS_KEY, '1');
            setVisible(false);
          }}
          className="rounded-full p-1 text-white/75 hover:bg-white/15 hover:text-white"
          aria-label="Dismiss app install banner"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
