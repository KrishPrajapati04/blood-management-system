import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import { FiBell, FiChevronDown, FiLogOut, FiMenu, FiSidebar, FiUser } from "react-icons/fi";
import { useAuth } from "../context/useAuth";
import { ROUTES } from "../routes/routePaths";
import { getUnreadCount } from "../services/notificationService";
import styles from "./Navbar.module.css";

const titles = {
  [ROUTES.userDashboard]: "Overview",
  [ROUTES.requestBlood]: "Request blood",
  [ROUTES.myRequests]: "My requests",
  [ROUTES.adminDashboard]: "Overview",
  [ROUTES.adminStocks]: "Blood inventory",
  [ROUTES.adminRequests]: "Blood requests",
  [ROUTES.adminUsers]: "Manage users",
  [ROUTES.notifications]: "Notifications",
  [ROUTES.profile]: "Profile",
};

export default function Navbar({ menuRef, onMenu, onCollapse }) {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [unreadState, setUnreadState] = useState({ userId: null, count: null });
  const unreadCount = unreadState.userId === user.id ? unreadState.count : null;
  const dropdownRef = useRef(null);
  const countRequest = useRef(0);
  useEffect(() => {
    let active = true;
    function loadCount() {
      const request = ++countRequest.current;
      getUnreadCount().then(count => {
        if (active && request === countRequest.current) setUnreadState({ userId: user.id, count });
      }).catch(() => {});
    }
    loadCount();
    window.addEventListener("bloodline:notifications-read", loadCount);
    return () => { active = false; window.removeEventListener("bloodline:notifications-read", loadCount); };
  }, [user.id]);
  useEffect(() => {
    if (!open) return;
    function close(event) {
      if (event.key === "Escape" || (event.type === "pointerdown" && !dropdownRef.current?.contains(event.target))) setOpen(false);
    }
    document.addEventListener("keydown", close);
    document.addEventListener("pointerdown", close);
    return () => { document.removeEventListener("keydown", close); document.removeEventListener("pointerdown", close); };
  }, [open]);
  const initials = (user.name || user.email || "B").trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase()).join("");
  return (
    <header className={styles.topbar}>
      <button ref={menuRef} className={`${styles.iconButton} ${styles.mobileToggle}`} type="button" aria-label="Open menu" onClick={onMenu}><FiMenu /></button>
      <button className={`${styles.iconButton} ${styles.desktopToggle}`} type="button" aria-label="Toggle sidebar" onClick={onCollapse}><FiSidebar /></button>
      <p className={styles.title}>{titles[pathname] || "Bloodline"}</p>
      <div className={styles.spacer} />
      <Link className={`${styles.iconButton} ${styles.bell}`} to={ROUTES.notifications} aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}><FiBell />{unreadCount > 0 && <span className={styles.count} aria-hidden="true">{unreadCount > 99 ? "99+" : unreadCount}</span>}</Link>
      <div className={styles.profile} ref={dropdownRef}>
        <button className={styles.profileButton} type="button" aria-label="Account menu" aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen(value => !value)}>
          <span className={styles.avatar} aria-hidden="true">{initials}</span>
          <span className={styles.name}>{user.name || user.email}</span>
          <FiChevronDown className={styles.chevron} aria-hidden="true" />
        </button>
        {open && <div className={styles.dropdown} role="menu">
          <Link role="menuitem" to={ROUTES.profile} onClick={() => setOpen(false)}><FiUser aria-hidden="true" /> Profile</Link>
          <button role="menuitem" type="button" onClick={logout}><FiLogOut aria-hidden="true" /> Sign out</button>
        </div>}
      </div>
    </header>
  );
}
