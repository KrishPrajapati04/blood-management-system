import { useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { FiEye, FiEyeOff, FiLock, FiMail } from "react-icons/fi";
import { useAuth } from "../../../context/useAuth";
import { ROUTES } from "../../../routes/routePaths";
import { validateLogin } from "../validation/loginValidation";
import styles from "./LoginForm.module.css";

function loginError(error) {
  if (!error.response) return "Unable to connect. Check your connection and try again.";
  switch (error.response.status) {
    case 400: return "Please check your details and try again.";
    case 401: return "Incorrect email or password. Please try again.";
    case 403: return "This account has been disabled. Contact support for help.";
    case 429: return "Too many attempts. Please wait a moment before trying again.";
    default: return "We couldn't sign you in right now. Please try again.";
  }
}

export default function LoginForm() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting.current) return;
    const validation = validateLogin({ email, password });
    setErrors(validation);
    setServerError("");
    if (Object.keys(validation).length) {
      (validation.email ? emailRef : passwordRef).current?.focus();
      return;
    }

    submitting.current = true;
    setPending(true);
    try {
      const user = await login({ email: email.trim().toLowerCase(), password });
      navigate(user.role === "admin" ? ROUTES.adminDashboard : ROUTES.userDashboard, { replace: true });
    } catch (error) {
      setServerError(error.message === "Unexpected login response" ? "We couldn't sign you in right now. Please try again." : loginError(error));
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return (
    <div className={styles.content}>
      <header className={styles.header}>
        <p className={styles.eyebrow}>BLOODLINE ACCOUNT</p>
        <h1>Welcome back</h1>
        <p className={styles.subtitle}>Sign in to your Bloodline account.</p>
      </header>
      <form className={styles.form} onSubmit={handleSubmit} noValidate aria-busy={pending}>
        {location.state?.registrationSuccess && <div className={styles.success} role="status">Account created. Sign in to continue.</div>}
        {serverError && <div className={styles.serverError} role="alert">{serverError}</div>}
        <div className={styles.field}>
          <label htmlFor="login-email">Email address</label>
          <div className={`${styles.inputWrap} ${errors.email ? styles.invalid : ""}`}>
            <FiMail className={styles.fieldIcon} aria-hidden="true" />
            <input ref={emailRef} id="login-email" name="email" type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(event) => { setEmail(event.target.value); setErrors((current) => ({ ...current, email: undefined })); setServerError(""); }} aria-invalid={!!errors.email} aria-describedby={errors.email ? "login-email-error" : undefined} disabled={pending} />
          </div>
          {errors.email && <p className={styles.fieldError} id="login-email-error" role="alert">{errors.email}</p>}
        </div>
        <div className={styles.field}>
          <label htmlFor="login-password">Password</label>
          <div className={`${styles.inputWrap} ${errors.password ? styles.invalid : ""}`}>
            <FiLock className={styles.fieldIcon} aria-hidden="true" />
            <input ref={passwordRef} id="login-password" name="password" type={visible ? "text" : "password"} autoComplete="current-password" placeholder="Enter your password" value={password} onChange={(event) => { setPassword(event.target.value); setErrors((current) => ({ ...current, password: undefined })); setServerError(""); }} aria-invalid={!!errors.password} aria-describedby={errors.password ? "login-password-error" : undefined} disabled={pending} />
            <button className={styles.visibility} type="button" onClick={() => setVisible((current) => !current)} aria-label={visible ? "Hide password" : "Show password"} aria-pressed={visible} disabled={pending}>{visible ? <FiEyeOff aria-hidden="true" /> : <FiEye aria-hidden="true" />}</button>
          </div>
          {errors.password && <p className={styles.fieldError} id="login-password-error" role="alert">{errors.password}</p>}
        </div>
        <button className={styles.submit} type="submit" disabled={pending}>
          {pending && <span className={styles.spinner} aria-hidden="true" />}
          <span>{pending ? "Signing in..." : "Sign in"}</span>
        </button>
      </form>
      <p className={styles.registration}>Don&apos;t have an account? <Link to={ROUTES.register}>Create account</Link></p>
    </div>
  );
}
