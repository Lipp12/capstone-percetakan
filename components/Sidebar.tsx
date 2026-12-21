"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { adminNav, type NavChild, type NavItem } from "@/components/nav-config";
import { useSidebar } from "@/components/SidebarContext";

export default function Sidebar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const { isMobileOpen, closeMobile } = useSidebar();
  const [lowStockCount, setLowStockCount] = useState(0);
  const [navigatingTo, setNavigatingTo] = useState<string | null>(null);
  const [openMenus, setOpenMenus] = useState<string[]>([]);
  const subMenuRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [subMenuHeight, setSubMenuHeight] = useState<Record<string, number>>({});

  const badgeValue = useCallback((key?: NavChild["badgeKey"]) => (key === "lowStock" ? lowStockCount : 0), [lowStockCount]);
  const isActivePath = useCallback((href: string) => pathname === href, [pathname]);
  const isItemActive = useCallback((item: NavItem) => item.href ? isActivePath(item.href) : (item.children ?? []).some((child) => isActivePath(child.href)), [isActivePath]);

  useEffect(() => { setNavigatingTo(null); closeMobile(); }, [pathname, closeMobile]);
  useEffect(() => {
    const activeParents = adminNav.flatMap((g) => g.items).filter((item) => item.children?.some((child) => isActivePath(child.href))).map((item) => item.label);
    setOpenMenus((prev) => { const merged = Array.from(new Set([...prev, ...activeParents])); return merged.length === prev.length ? prev : merged; });
  }, [pathname, isActivePath]);
  useEffect(() => {
    const heights: Record<string, number> = {};
    openMenus.forEach((key) => { const el = subMenuRefs.current[key]; if (el) heights[key] = el.scrollHeight || 0; });
    setSubMenuHeight((prev) => ({ ...prev, ...heights }));
  }, [openMenus]);
  useEffect(() => {
    let mounted = true;
    async function checkLowStock() {
      try { const res = await fetch("/api/materials?lowStock=true"); if (res.ok && mounted) { const data = await res.json(); setLowStockCount(data.materials?.length || 0); } } catch {}
    }
    checkLowStock();
    const timer = setInterval(checkLowStock, 60000);
    return () => { mounted = false; clearInterval(timer); };
  }, []);

  const handleNavigate = (href: string) => { closeMobile(); if (pathname !== href) setNavigatingTo(href); };
  const toggleMenu = (label: string) => setOpenMenus((prev) => prev.includes(label) ? prev.filter((k) => k !== label) : [...prev, label]);
  const userName = session?.user?.name || "Admin";
  const userRole = (session?.user as { role?: string })?.role || "Admin";
  const initials = userName.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();

  const renderItem = (item: NavItem) => {
    const hasChildren = Boolean(item.children?.length);
    if (!hasChildren && item.href) {
      const isActive = isActivePath(item.href);
      const isPending = navigatingTo === item.href;
      return (
        <li key={item.href}>
          <Link href={item.href} onClick={() => handleNavigate(item.href as string)} aria-current={isActive ? "page" : undefined}
            className={cn("flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors", isActive ? "bg-primary text-on-primary" : "text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface")}>
            <div className="flex items-center gap-3"><item.icon className="h-4 w-4 shrink-0" aria-hidden /><span>{item.label}</span></div>
            {isPending ? <span className="sr-only">Memuat</span> : null}
          </Link>
        </li>
      );
    }
    const isOpenMenu = openMenus.includes(item.label);
    const isParentActive = isItemActive(item);
    const height = subMenuHeight[item.label] ?? 0;
    return (
      <li key={item.label}>
        <button type="button" onClick={() => toggleMenu(item.label)} aria-expanded={isOpenMenu}
          className={cn("flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors", isParentActive ? "bg-primary-container text-primary" : "text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface")}>
          <div className="flex items-center gap-3"><item.icon className="h-4 w-4 shrink-0" aria-hidden /><span>{item.label}</span></div>
          <ChevronDown className={cn("h-4 w-4 shrink-0 transition-transform duration-200", isOpenMenu ? "rotate-180" : "")} aria-hidden />
        </button>
        <div ref={(el) => { subMenuRefs.current[item.label] = el; }} className="overflow-hidden transition-[height] duration-200 ease-in-out" style={{ height: isOpenMenu ? `${height}px` : "0px" }}>
          <ul className="mt-1 ml-5 space-y-1 border-l border-outline-variant/70 pl-3">
            {(item.children ?? []).map((child) => {
              const isActive = isActivePath(child.href);
              const isPending = navigatingTo === child.href;
              const count = badgeValue(child.badgeKey);
              return (
                <li key={child.href}>
                  <Link href={child.href} onClick={() => handleNavigate(child.href)} aria-current={isActive ? "page" : undefined}
                    className={cn("flex items-center justify-between rounded-lg px-3 py-2 text-sm transition-colors", isActive ? "bg-white font-medium text-primary ring-1 ring-outline-variant/60" : "text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface")}>
                    <div className="flex items-center gap-2.5"><child.icon className="h-4 w-4 shrink-0" aria-hidden /><span>{child.label}</span></div>
                    {isPending ? null : count > 0 ? <span className="inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-error px-1.5 py-0.5 text-[10px] font-semibold text-white tabular-nums">{count}</span> : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </li>
    );
  };

  return (
    <aside className={cn("fixed left-0 top-0 z-50 flex h-full w-72 flex-col justify-between border-r border-outline-variant/60 bg-[#FCF9F4] transition-transform duration-300 ease-in-out", isMobileOpen ? "translate-x-0" : "-translate-x-full", "xl:translate-x-0")} aria-label="Navigasi admin">
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="border-b border-outline-variant/60 px-5 py-5">
          <Link href="/admin/dashboard" className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-sm font-bold text-on-primary">F</div>
            <div className="min-w-0">
              <p className="font-heading text-base font-semibold leading-tight text-on-surface">Faeyza Printing</p>
              <p className="mt-0.5 text-[11px] uppercase tracking-[0.05em] text-on-surface-variant">Panel operasional</p>
            </div>
          </Link>
        </div>
        <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto px-3 py-4">
          <nav className="flex flex-col gap-5">
            {adminNav.map((group) => (
              <div key={group.title}>
                <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-outline">{group.title}</p>
                <ul className="flex flex-col gap-1">{group.items.map(renderItem)}</ul>
              </div>
            ))}
          </nav>
        </div>
      </div>
      <div className="border-t border-outline-variant/60 p-4">
        <div className="flex items-center justify-between gap-3 rounded-xl border border-outline-variant/60 bg-white p-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-container text-xs font-semibold text-primary">{initials}</div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-on-surface">{userName}</p>
              <p className="truncate text-xs text-on-surface-variant">{userRole}</p>
            </div>
          </div>
          <button type="button" onClick={() => signOut({ callbackUrl: "/login" })} title="Keluar" className="shrink-0 rounded-lg p-2 text-on-surface-variant transition-colors hover:bg-surface-container hover:text-primary">
            <LogOut className="h-4 w-4" aria-hidden />
            <span className="sr-only">Keluar</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
