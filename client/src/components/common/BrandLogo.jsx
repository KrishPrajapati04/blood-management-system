import styles from "./BrandLogo.module.css";

export default function BrandLogo({ light = false, compact = false }) {
  return (
    <span className={`${styles.logo} ${light ? styles.light : ""} ${compact ? styles.compact : ""}`} aria-label="Bloodline">
      <svg className={styles.symbol} viewBox="0 0 40 44" fill="none" aria-hidden="true" focusable="false">
        <path d="M20 2C15.6 9.6 4 20.8 4 29.4 4 38 11.2 42 20 42s16-4 16-12.6C36 20.8 24.4 9.6 20 2Z" fill="currentColor" />
        <path d="M11.7 32.8c6.6-1.1 13.2-6.1 17.1-13.7-1.3 8.4-5.4 14.5-11.6 17.8" stroke="var(--logo-cut)" strokeWidth="3.2" strokeLinecap="round" />
      </svg>
      <span className={styles.wordmark}>Bloodline</span>
    </span>
  );
}
