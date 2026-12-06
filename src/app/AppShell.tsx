import { useEffect, useRef } from "react";
import { NavLink, Outlet, useLocation } from "react-router";
import type { Shortcut } from "./shortcuts.ts";
import styles from "./AppShell.module.css";

const TABS = [
  { to: "/", label: "Home", end: true },
  { to: "/dictionary", label: "Dictionary", end: false },
  { to: "/settings", label: "Settings", end: false },
];

/**
 * The nav's keys, by the screen showing (exactly: What's new and Version have
 * their own Esc back to Settings). Home's letters name the tab, as G, C and P
 * name its rows, with no keycaps; Dictionary and Settings go Home on Esc.
 */
const NAV_SHORTCUTS: Record<string, Partial<Record<string, Shortcut>>> = {
  "/": { "/dictionary": "d", "/settings": "s" },
  "/dictionary": { "/": "Escape" },
  "/settings": { "/": "Escape" },
};

export default function AppShell() {
  const shell = useRef<HTMLDivElement>(null);
  const nav = useRef<HTMLElement>(null);
  const keys = NAV_SHORTCUTS[useLocation().pathname] ?? {};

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
            data-shortcut={keys[tab.to]}
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
