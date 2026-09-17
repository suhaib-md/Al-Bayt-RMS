"use client";

import { useState, useEffect } from "react";

type Props = {
  message: string;
};

export default function AnnouncementBanner({ message }: Props) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const dismissed = sessionStorage.getItem("announcement_dismissed");
    if (!dismissed) setVisible(true);
  }, []);

  function dismiss() {
    sessionStorage.setItem("announcement_dismissed", "1");
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div className="bg-amber-600 text-white text-sm px-4 py-2 flex items-center justify-between">
      <span className="flex-1 text-center font-medium">{message}</span>
      <button
        onClick={dismiss}
        aria-label="Dismiss announcement"
        className="ml-4 text-white/80 hover:text-white text-lg leading-none"
      >
        ×
      </button>
    </div>
  );
}
