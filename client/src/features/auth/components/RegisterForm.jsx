import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { FiEye, FiEyeOff, FiLock, FiMail, FiPhone, FiUser } from "react-icons/fi";
import { register } from "../../../services/authService";
import { ROUTES } from "../../../routes/routePaths";
import { BLOOD_GROUPS, validateRegistration } from "../validation/registerValidation";
import shared from "./LoginForm.module.css";
import styles from "./RegisterForm.module.css";

const initialValues = { name: "", email: "", phone: "", bloodGroup: "", password: "", confirmPassword: "" };
const fieldNames = Object.keys(initialValues);

function registrationError(error) {
  if (!error.response) return "Unable to connect. Check your connection and try again.";
  if (error.response.status === 429) return "Too many attempts. Please wait a moment before trying again.";
  return "We couldn't create your account right now. Please try again.";
}

export default function RegisterForm() {
  const navigate = useNavigate();
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [visible, setVisible] = useState({ password: false, confirmPassword: false });
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);
  const focusOnReady = useRef(null);

  useEffect(() => {
    if (!pending && focusOnReady.current) {
      document.getElementById(`register-${focusOnReady.current}`)?.focus();
      focusOnReady.current = null;
    }
  }, [pending, errors]);

  function updateField(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
    setServerError("");
  }

  function focusFirstError(nextErrors) {
    const first = fieldNames.find((name) => nextErrors[name]);
    if (first) document.getElementById(`register-${first}`)?.focus();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting.current) return;
    const validation = validateRegistration(values);
    setErrors(validation);
    setServerError("");
    if (Object.keys(validation).length) {
      focusFirstError(validation);
      return;
    }

    submitting.current = true;
    setPending(true);
    try {
      const result = await register({
        name: values.name.trim(),
        email: values.email.trim().toLowerCase(),
        phone: values.phone.trim(),
        bloodGroup: values.bloodGroup,
        password: values.password,
      });
      if (!result?.success || !result?.data?.user) throw new Error("Unexpected registration response");
      navigate(ROUTES.login, { replace: true, state: { registrationSuccess: true } });
    } catch (error) {
      if (error.response?.status === 409) {
        const nextErrors = { email: "An account with this email already exists." };
        setErrors(nextErrors);
        focusOnReady.current = "email";
      } else if (error.response?.status === 400 && Array.isArray(error.response.data?.errors)) {
        const nextErrors = {};
        for (const issue of error.response.data.errors) {
          if (fieldNames.includes(issue.field) && issue.field !== "confirmPassword") {
            nextErrors[issue.field] = issue.field === "phone" ? "Enter a valid phone number." : issue.field === "password" ? "Use 8 to 72 characters for your password." : `Please check your ${issue.field === "bloodGroup" ? "blood group" : issue.field}.`;
          }
        }
        if (Object.keys(nextErrors).length) {
          setErrors(nextErrors);
          focusOnReady.current = fieldNames.find((name) => nextErrors[name]);
        } else setServerError("Please check your details and try again.");
      } else {
        setServerError(error.message === "Unexpected registration response" ? "We couldn't create your account right now. Please try again." : registrationError(error));
      }
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  function passwordField(name, label, placeholder) {
    return (
      <div className={shared.field}>
        <label htmlFor={`register-${name}`}>{label}</label>
        <div className={`${shared.inputWrap} ${errors[name] ? shared.invalid : ""}`}>
          <FiLock className={shared.fieldIcon} aria-hidden="true" />
          <input id={`register-${name}`} name={name} type={visible[name] ? "text" : "password"} autoComplete="new-password" placeholder={placeholder} value={values[name]} onChange={updateField} aria-invalid={!!errors[name]} aria-describedby={[name === "password" ? "register-password-help" : "", errors[name] ? `register-${name}-error` : ""].filter(Boolean).join(" ") || undefined} disabled={pending} />
          <button className={shared.visibility} type="button" onClick={() => setVisible((current) => ({ ...current, [name]: !current[name] }))} aria-label={`${visible[name] ? "Hide" : "Show"} ${name === "password" ? "password" : "confirmation password"}`} aria-pressed={visible[name]} disabled={pending}>{visible[name] ? <FiEyeOff aria-hidden="true" /> : <FiEye aria-hidden="true" />}</button>
        </div>
        {name === "password" && <p className={styles.guidance} id="register-password-help">Use 8 to 72 characters.</p>}
        {errors[name] && <p className={shared.fieldError} id={`register-${name}-error`} role="alert">{errors[name]}</p>}
      </div>
    );
  }

  return (
    <div className={`${shared.content} ${styles.content}`}>
      <header className={`${shared.header} ${styles.header}`}>
        <h1>Create your account</h1>
        <p className={shared.subtitle}>Join Bloodline to request blood and track your requests.</p>
      </header>
      <form className={`${shared.form} ${styles.form}`} onSubmit={handleSubmit} noValidate aria-busy={pending}>
        {serverError && <div className={shared.serverError} role="alert">{serverError}</div>}
        <div className={shared.field}>
          <label htmlFor="register-name">Full name</label>
          <div className={`${shared.inputWrap} ${errors.name ? shared.invalid : ""}`}>
            <FiUser className={shared.fieldIcon} aria-hidden="true" />
            <input id="register-name" name="name" autoComplete="name" placeholder="Your full name" value={values.name} onChange={updateField} aria-invalid={!!errors.name} aria-describedby={errors.name ? "register-name-error" : undefined} disabled={pending} />
          </div>
          {errors.name && <p className={shared.fieldError} id="register-name-error" role="alert">{errors.name}</p>}
        </div>
        <div className={shared.field}>
          <label htmlFor="register-email">Email address</label>
          <div className={`${shared.inputWrap} ${errors.email ? shared.invalid : ""}`}>
            <FiMail className={shared.fieldIcon} aria-hidden="true" />
            <input id="register-email" name="email" type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" value={values.email} onChange={updateField} aria-invalid={!!errors.email} aria-describedby={errors.email ? "register-email-error" : undefined} disabled={pending} />
          </div>
          {errors.email && <p className={shared.fieldError} id="register-email-error" role="alert">{errors.email}</p>}
        </div>
        <div className={styles.row}>
          <div className={shared.field}>
            <label htmlFor="register-phone">Phone number</label>
            <div className={`${shared.inputWrap} ${errors.phone ? shared.invalid : ""}`}>
              <FiPhone className={shared.fieldIcon} aria-hidden="true" />
              <input id="register-phone" name="phone" type="tel" autoComplete="tel" placeholder="Your phone number" value={values.phone} onChange={updateField} aria-invalid={!!errors.phone} aria-describedby={errors.phone ? "register-phone-error" : undefined} disabled={pending} />
            </div>
            {errors.phone && <p className={shared.fieldError} id="register-phone-error" role="alert">{errors.phone}</p>}
          </div>
          <div className={shared.field}>
            <label htmlFor="register-bloodGroup">Blood group</label>
            <div className={`${shared.inputWrap} ${styles.selectWrap} ${errors.bloodGroup ? shared.invalid : ""}`}>
              <select id="register-bloodGroup" name="bloodGroup" className={!values.bloodGroup ? styles.placeholder : undefined} value={values.bloodGroup} onChange={updateField} aria-invalid={!!errors.bloodGroup} aria-describedby={errors.bloodGroup ? "register-bloodGroup-error" : undefined} disabled={pending}>
                <option value="">Select group</option>
                {BLOOD_GROUPS.map((group) => <option key={group} value={group}>{group}</option>)}
              </select>
            </div>
            {errors.bloodGroup && <p className={shared.fieldError} id="register-bloodGroup-error" role="alert">{errors.bloodGroup}</p>}
          </div>
        </div>
        {passwordField("password", "Password", "Create a password")}
        {passwordField("confirmPassword", "Confirm password", "Confirm your password")}
        <button className={shared.submit} type="submit" disabled={pending}>
          {pending && <span className={shared.spinner} aria-hidden="true" />}
          <span>{pending ? "Creating account..." : "Create account"}</span>
        </button>
      </form>
      <p className={shared.registration}>Already have an account? <Link to={ROUTES.login}>Sign in</Link></p>
    </div>
  );
}
