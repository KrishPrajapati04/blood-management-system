import { Outlet, useLocation } from "react-router";
import { useEffect, useRef, useState } from "react";
import Sidebar from "../components/Sidebar";
import Navbar from "../components/Navbar";
import styles from "./ApplicationLayout.module.css";

export default function ApplicationLayout() {
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerRef = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!drawerOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    drawerRef.current?.querySelector("button, a")?.focus();
    function onKeyDown(event) {
      if (event.key === "Escape") {
        setDrawerOpen(false);
        menuRef.current?.focus();
      }
      if (event.key === "Tab") {
        const controls = [...drawerRef.current.querySelectorAll("a, button")];
        const first = controls[0];
        const last = controls.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [drawerOpen]);

  return (
    <div className={`${styles.shell} ${collapsed ? styles.collapsed : ""}`}>
      {drawerOpen && <button className={styles.backdrop} aria-label="Close navigation" onClick={() => setDrawerOpen(false)} />}
      <div ref={drawerRef} className={`${styles.sidebar} ${drawerOpen ? styles.open : ""}`}>
        <Sidebar collapsed={collapsed} mobileOpen={drawerOpen} onCollapse={() => setCollapsed(value => !value)} onClose={() => { setDrawerOpen(false); menuRef.current?.focus(); }} onNavigate={() => { if (drawerOpen) { setDrawerOpen(false); menuRef.current?.focus(); } }} />
      </div>
      <div className={styles.workspace} inert={drawerOpen ? true : undefined}>
        <Navbar menuRef={menuRef} onMenu={() => setDrawerOpen(true)} onCollapse={() => setCollapsed(value => !value)} />
        <div key={pathname} className={styles.content}><Outlet /></div>
      </div>
    </div>
  );
}
