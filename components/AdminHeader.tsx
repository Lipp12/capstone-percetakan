"use client";

import { Menu } from "lucide-react";
import { useSidebar } from "@/components/SidebarContext";

/** Bar atas khusus mobile: hanya tombol buka/tutup sidebar. Di desktop tidak tampil. */
export default function AdminHeader() {
  const { isMobileOpen, toggleMobile } = useSidebar();

  return (
    <header className="shrink-0 xl:hidden">
      <div className="flex items-center px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={toggleMobile}
          aria-label={isMobileOpen ? "Tutup navigasi" : "Buka navigasi"}
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-outline-variant/60 bg-white text-on-surface-variant transition-colors hover:text-on-surface"
        >
          <Menu className="h-5 w-5" aria-hidden />
        </button>
      </div>
    </header>
  );
}
