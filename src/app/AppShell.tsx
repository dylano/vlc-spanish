import { useEffect, useRef } from "react";
import { NavLink, Outlet, useLocation } from "react-router";
import type { Shortcut } from "./shortcuts.ts";
import styles from "./AppShell.module.css";

/**
 * The nav, and its keys on every screen that shows it: D and S name their tab
 * (no keycaps, as on Home's rows). A tab's key is left off while it is the
 * screen showing, so pressing it does not stack the same screen in history.
 */
const TABS: { to: string; label: string; end: boolean; shortcut?: Shortcut }[] = [
  { to: "/", label: "Home", end: true },
  { to: "/dictionary", label: "Dictionary", end: false, shortcut: "d" },
  { to: "/settings", label: "Settings", end: false, shortcut: "s" },
];

/**
 * Screens with no back link of their own, where Esc goes Home. Exactly these:
 * What's new and Version have their own Esc, back to Settings.
 */
const ESCAPE_HOME = new Set(["/dictionary", "/settings"]);

export default function AppShell() {
  const shell = useRef<HTMLDivElement>(null);
  const nav = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  const shortcutFor = (tab: (typeof TABS)[number]): Shortcut | undefined => {
    if (tab.to === pathname) return undefined;
    if (tab.to === "/" && ESCAPE_HOME.has(pathname)) return "Escape";
    return tab.shortcut;
  };

  // The nav's height as --nav-height, so a screen can stick something just above
  // it (Custom practice's Start button). Measured rather than written down: it
  // includes the phone's safe-area inset, which only the browser knows.
  useEffect(() => {
    const bar = nav.current;
    if (!bar || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(() => {
      shell.current?.style.setProperty("--nav-height", `${bar.offsetHeight}px`);
    });
    observer.observe(bar);
    return () => {
      observer.disconnect();
    };
  }, []);

  return (
    <div ref={shell} className={styles.shell}>
      <main className={styles.main}>
        <Outlet />
      </main>
      <nav ref={nav} className={styles.nav} aria-label="Main">
        {TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            className={styles.navLink}
            data-shortcut={shortcutFor(tab)}
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
