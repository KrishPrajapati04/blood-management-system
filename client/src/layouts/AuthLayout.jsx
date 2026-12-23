import BrandLogo from "../components/common/BrandLogo";
import AuthArtwork from "../features/auth/components/AuthArtwork";
import { Outlet } from "react-router";
import styles from "./AuthLayout.module.css";

export default function AuthLayout({ children }) {
  return (
    <main className={styles.layout}>
      <aside className={styles.brandPanel} aria-label="About Bloodline">
        <div className={styles.desktopLogo}><BrandLogo light /></div>
        <div className={styles.mobileLogo}><BrandLogo light compact /></div>
        <div className={styles.mobileArtwork}><AuthArtwork compact /></div>
        <div className={styles.artwork}><AuthArtwork /></div>
        <div className={styles.message}>
          <h2>Connecting care.<br />Supporting lives.</h2>
          <p>Manage blood requests and stay informed at every step.</p>
        </div>
      </aside>
      <section className={styles.formPanel}>{children ?? <Outlet />}</section>
    </main>
  );
}
