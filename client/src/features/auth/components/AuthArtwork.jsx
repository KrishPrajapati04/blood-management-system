import styles from "./AuthArtwork.module.css";

export default function AuthArtwork({ compact = false }) {
  const suffix = compact ? "mobile" : "desktop";
  const contourId = `bloodline-contour-${suffix}`;
  const glowId = `bloodline-glow-${suffix}`;
  return (
    <svg className={`${styles.art} ${compact ? styles.compact : ""}`} viewBox="0 0 560 540" fill="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={contourId} x1="128" y1="75" x2="447" y2="464" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFE0E7" /><stop offset=".37" stopColor="#F5A0B6" /><stop offset=".72" stopColor="#DC688C" /><stop offset="1" stopColor="#A92C56" />
        </linearGradient>
        <radialGradient id={glowId}><stop stopColor="#C64D72" stopOpacity=".22"/><stop offset="1" stopColor="#C64D72" stopOpacity="0"/></radialGradient>
      </defs>
      {!compact && <ellipse cx="295" cy="300" rx="247" ry="215" fill={`url(#${glowId})`} />}
      {Array.from({ length: 12 }, (_, index) => {
        const inset = index * 12;
        return <path key={index} className={styles.contour} style={{ animationDelay: `${index * 38}ms` }} d={`M280 ${55 + inset * .86} C${225 - inset * .25} ${136 + inset * .8}, ${100 + inset * .5} ${254 + inset * .36}, ${102 + inset * .83} ${340 - inset * .15} C${105 + inset * 1.03} ${436 - inset * .35}, ${184 + inset * .46} ${486 - inset * .48}, 280 ${486 - inset * .48} C${376 - inset * .46} ${486 - inset * .48}, ${455 - inset * 1.03} ${436 - inset * .35}, ${458 - inset * .83} ${340 - inset * .15} C${460 - inset * .5} ${254 + inset * .36}, ${335 + inset * .25} ${136 + inset * .8}, 280 ${55 + inset * .86}Z`} stroke={`url(#${contourId})`} strokeWidth={index === 0 ? 1.7 : 1.3} opacity={.84 - index * .038} />;
      })}
      {!compact && <g stroke={`url(#${contourId})`} strokeLinecap="round" fill="none">
        <path d="M162 393 C208 376 276 332 331 250" strokeOpacity=".52" strokeWidth="1.7" />
        <path d="M181 402 C227 380 288 337 335 267" strokeOpacity=".28" strokeWidth="1.2" />
      </g>}
    </svg>
  );
}
