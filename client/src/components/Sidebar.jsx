import { NavLink, useLocation } from "react-router";
import { FiActivity, FiBell, FiBox, FiChevronLeft, FiChevronRight, FiClipboard, FiDroplet, FiLogOut, FiUser, FiUsers, FiX } from "react-icons/fi";
import BrandLogo from "./common/BrandLogo";
import { useAuth } from "../context/useAuth";
import { ROUTES } from "../routes/routePaths";
import styles from "./Sidebar.module.css";

const common = [
  { label: "Notifications", to: ROUTES.notifications, icon: FiBell },
  { label: "Profile", to: ROUTES.profile, icon: FiUser },
];
const userItems = [
  { label: "Overview", to: ROUTES.userDashboard, icon: FiActivity },
  { label: "Request blood", to: ROUTES.requestBlood, icon: FiDroplet },
  { label: "My requests", to: ROUTES.myRequests, icon: FiClipboard },
  ...common,
];
const adminItems = [
  { label: "Overview", to: ROUTES.adminDashboard, icon: FiActivity },
  { label: "Blood inventory", to: ROUTES.adminStocks, icon: FiBox },
  { label: "Blood requests", to: ROUTES.adminRequests, icon: FiClipboard },
  { label: "Manage users", to: ROUTES.adminUsers, icon: FiUsers },
  ...common,
];

export default function Sidebar({ collapsed, mobileOpen, onCollapse, onClose, onNavigate }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const items = user.role === "admin" ? adminItems : userItems;

  return (
    <aside className={`${styles.sidebar} ${collapsed ? styles.collapsed : ""}`} aria-label="Main navigation">
      <div className={styles.brand}>
        <NavLink to={user.role === "admin" ? ROUTES.adminDashboard : ROUTES.userDashboard} onClick={onNavigate} aria-label="Bloodline overview">
          <BrandLogo light compact />
        </NavLink>
        <button className={styles.close} type="button" aria-label="Close menu" onClick={onClose}><FiX /></button>
      </div>
      <nav className={styles.nav} aria-label="Primary">
        {items.map(({ label, to, icon: Icon }) =>
          <NavLink key={to} to={to} onClick={onNavigate} aria-label={collapsed && !mobileOpen ? label : undefined} aria-current={location.pathname === to ? "page" : undefined} className={`${styles.link} ${location.pathname === to ? styles.active : ""}`} title={collapsed && !mobileOpen ? label : undefined}>
            <Icon aria-hidden="true" /><span>{label}</span>
          </NavLink>
        )}
      </nav>
      <div className={styles.bottom}>
        <button className={styles.link} type="button" onClick={logout}><FiLogOut aria-hidden="true" /><span>Sign out</span></button>
        <button className={styles.collapse} type="button" onClick={onCollapse} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} title={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
          {collapsed ? <FiChevronRight /> : <FiChevronLeft />}<span>Collapse sidebar</span>
        </button>
      </div>
    </aside>
  );
}
