import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { FiArrowRight, FiArrowUpRight, FiBell, FiCheckCircle, FiClipboard, FiDroplet, FiMenu, FiShield, FiX } from "react-icons/fi";
import BrandLogo from "../components/common/BrandLogo";
import { useAuth } from "../context/useAuth";
import { ROUTES } from "../routes/routePaths";
import memberDashboard from "../assets/landing/member-dashboard.png";
import memberRequests from "../assets/landing/member-requests.png";
import adminDashboard from "../assets/landing/admin-dashboard-demo.png";
import inventory from "../assets/landing/blood-inventory-demo.png";
import styles from "./Home.module.css";

const steps = [
  { title: "Submit a request", detail: "Share the blood group, units, hospital and needed-by date.", icon: FiClipboard },
  { title: "Administrator review", detail: "An administrator approves or records a reason for rejection.", icon: FiShield },
  { title: "Track progress", detail: "See the current status and receive updates in your account.", icon: FiCheckCircle },
];

export default function Home() {
  const { status, user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const rootRef = useRef(null);
  const signedIn = status === "ready" && ["user", "admin"].includes(user?.role);
  const dashboard = user?.role === "admin" ? ROUTES.adminDashboard : ROUTES.userDashboard;

  useEffect(() => {
    document.title = "Bloodline | Request blood. Track every step.";
    const items = rootRef.current?.querySelectorAll("[data-reveal]");
    if (!items?.length || !window.IntersectionObserver || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add(styles.visible); observer.unobserve(entry.target); }
    }), { threshold: 0.08 });
    items.forEach(item => { item.classList.add(styles.reveal); observer.observe(item); });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = event => { if (event.key === "Escape") setMenuOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);
  return <div className={styles.page} ref={rootRef} data-bloodline-home>
    <header className={styles.header}><nav className={styles.nav} aria-label="Main navigation">
      <Link to="/" aria-label="Bloodline home" onClick={closeMenu}><BrandLogo /></Link>
      <div className={styles.navLinks}><a href="#how-it-works">How it works</a><a href="#features">Features</a></div>
      <div className={styles.navActions}>{signedIn ? <Link className={styles.navCta} to={dashboard}>Dashboard <FiArrowUpRight aria-hidden="true" /></Link> : <><Link to={ROUTES.login}>Sign in</Link><Link className={styles.navCta} to={ROUTES.register}>Get started <FiArrowUpRight aria-hidden="true" /></Link></>}</div>
      <button type="button" className={styles.menuButton} aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen} aria-controls="landing-menu" onClick={() => setMenuOpen(open => !open)}>{menuOpen ? <FiX aria-hidden="true" /> : <FiMenu aria-hidden="true" />}</button>
    </nav>{menuOpen && <nav className={styles.mobileMenu} id="landing-menu" aria-label="Mobile navigation"><a href="#how-it-works" onClick={closeMenu}>How it works</a><a href="#features" onClick={closeMenu}>Features</a>{signedIn ? <Link to={dashboard} onClick={closeMenu}>Dashboard</Link> : <><Link to={ROUTES.login} onClick={closeMenu}>Sign in</Link><Link to={ROUTES.register} onClick={closeMenu}>Get started</Link></>}</nav>}</header>

    <main>
      <section className={styles.hero} aria-labelledby="hero-title"><div className={styles.heroInner}>
        <div className={styles.heroCopy}><p className={styles.kicker}>A clearer way to coordinate care</p><h1 id="hero-title">Request blood.<br /><em>Track every step.</em></h1><p className={styles.lead}>Submit a blood request, follow each decision, and stay informed in one thoughtful workspace.</p><div className={styles.heroActions}>{signedIn ? <Link className={styles.primary} to={dashboard}>Go to dashboard <FiArrowUpRight aria-hidden="true" /></Link> : <Link className={styles.primary} to={ROUTES.register}>Get started <FiArrowUpRight aria-hidden="true" /></Link>}<a href="#how-it-works" className={styles.textLink}>How it works <FiArrowRight aria-hidden="true" /></a></div><p className={styles.heroFootnote}>For members and the administrators supporting them.</p></div>
        <figure className={styles.heroVisual}><div className={styles.heroBackdrop} aria-hidden="true" /><div className={styles.browserFrame}><div className={styles.browserTop}><span aria-hidden="true"><i /><i /><i /></span><small>Member overview</small></div><a href={memberDashboard} target="_blank" rel="noopener noreferrer" aria-label="Open member dashboard screenshot at full size"><img src={memberDashboard} alt="Bloodline member dashboard showing fictional Bruce Wayne request data" fetchPriority="high" /></a></div><figcaption>Member dashboard · demonstration data</figcaption></figure>
      </div></section>

      <section className={styles.how} id="how-it-works" aria-labelledby="how-title"><div className={styles.sectionIntro} data-reveal><p className={styles.label}>HOW IT WORKS</p><h2 id="how-title">A clear path from request<br />to resolution.</h2><p>Each step has a purpose. Members stay informed while administrators manage the review.</p></div><div className={styles.workflow}>{steps.map((step, index) => <article className={styles.step} data-reveal key={step.title} style={{ "--stagger": `${index * 90}ms` }}><div className={styles.stepTop}><span className={styles.stepIcon}><step.icon aria-hidden="true" /></span><span className={styles.stepNumber}>0{index + 1}</span></div><h3>{step.title}</h3><p>{step.detail}</p></article>)}</div></section>

      <section className={styles.member} id="features" aria-labelledby="member-title"><div className={styles.experienceGrid}><div className={styles.experienceCopy} data-reveal><p className={styles.label}>THE MEMBER EXPERIENCE</p><h2 id="member-title">Know where your request stands.</h2><p>Submit the details once. Follow the status of each request, review your history, and get notifications when an administrator records a decision or fulfillment.</p><div className={styles.featureLines}><p><FiClipboard aria-hidden="true" /> Request details and status tracking</p><p><FiBell aria-hidden="true" /> Notifications and rejection feedback</p></div>{signedIn && user.role === "user" ? <Link className={styles.textLink} to={ROUTES.myRequests}>View your requests <FiArrowRight aria-hidden="true" /></Link> : <Link className={styles.textLink} to={ROUTES.register}>Create an account <FiArrowRight aria-hidden="true" /></Link>}</div><figure className={styles.memberVisual} data-reveal><a href={memberRequests} target="_blank" rel="noopener noreferrer" aria-label="Open member request history screenshot at full size"><img src={memberRequests} alt="Bloodline member request history with fictional Bruce Wayne request data" loading="lazy" /></a><figcaption>Request history · demonstration data</figcaption></figure></div></section>

      <section className={styles.admin} aria-labelledby="admin-title"><div className={styles.adminInner}><div className={styles.adminVisual} data-reveal><figure className={styles.adminMain}><a href={adminDashboard} target="_blank" rel="noopener noreferrer" aria-label="Open administrator dashboard screenshot at full size"><img src={adminDashboard} alt="Anonymized Bloodline administrator dashboard with example operations data" loading="lazy" /></a><figcaption>Administrator overview · demonstration data</figcaption></figure><figure className={styles.adminInset}><a href={inventory} target="_blank" rel="noopener noreferrer" aria-label="Open inventory screenshot at full size"><img src={inventory} alt="Anonymized Bloodline inventory page with example stock cards and movement history" loading="lazy" /></a><figcaption>Inventory and audit history · demonstration data</figcaption></figure></div><div className={styles.adminCopy} data-reveal><p className={styles.label}>THE ADMINISTRATOR EXPERIENCE</p><h2 id="admin-title">Operational clarity, without guesswork.</h2><p>Review requests by status and urgency, keep an eye on stock alerts, restock blood groups, and inspect transaction history.</p><div className={styles.featureLines}><p><FiShield aria-hidden="true" /> Request review and management</p><p><FiDroplet aria-hidden="true" /> Inventory oversight and stock movements</p></div><small>Images show demonstration data, not live or publicly accessible inventory.</small></div></div></section>

      <section className={styles.finalCta} aria-labelledby="cta-title"><div data-reveal><p className={styles.label}>START WITH CLARITY</p><h2 id="cta-title">Make the next step<br /><em>easier to see.</em></h2><p>Create an account to submit and track your requests in one place.</p>{signedIn ? <Link to={dashboard} className={styles.ctaButton}>Open dashboard <FiArrowUpRight aria-hidden="true" /></Link> : <Link to={ROUTES.register} className={styles.ctaButton}>Create an account <FiArrowUpRight aria-hidden="true" /></Link>}</div><FiDroplet className={styles.ctaArt} aria-hidden="true" /></section>
    </main>
    <footer className={styles.footer}><div><Link to="/" aria-label="Bloodline home"><BrandLogo compact /></Link><p>Bloodline is an educational demonstration, not an emergency or clinical service.</p></div><nav aria-label="Footer navigation"><a href="#how-it-works">How it works</a><a href="#features">Features</a>{signedIn ? <Link to={dashboard}>Dashboard</Link> : <><Link to={ROUTES.login}>Sign in</Link><Link to={ROUTES.register}>Get started</Link></>}</nav></footer>
  </div>;
}
