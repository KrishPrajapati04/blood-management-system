import { useRef, useState } from "react";
import { z } from "zod";
import { FiUser, FiShield, FiMail, FiLock } from "react-icons/fi";
import { useAuth } from "../context/useAuth";
import { updateProfile } from "../services/profileService";
import styles from "./Profile.module.css";

const schema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters long").max(80, "Name cannot exceed 80 characters"),
  phone: z.string().trim().regex(/^\+?[0-9()\-\s]{7,20}$/, "Please provide a valid phone number"),
});
const fields = user => ({ name: user.name?.trim() || "", phone: user.phone?.trim() || "" });
const nameSchema = schema.pick({ name: true });
const phoneSchema = schema.pick({ phone: true });

export default function Profile() {
  const { user, updateUser } = useAuth();
  const [values, setValues] = useState(() => fields(user));
  const [baseline, setBaseline] = useState(() => fields(user));
  const [errors, setErrors] = useState({});
  const [saveError, setSaveError] = useState("");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const validation = schema.safeParse(values);
  const normalized = validation.success ? validation.data : null;
  const isDirty = normalized
    ? Object.keys(baseline).some(key => normalized[key] !== baseline[key])
    : Object.keys(baseline).some(key => values[key] !== baseline[key]);
  const initials = (user.name || user.email || "B").trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase()).join("");

  function change(event) {
    const { name, value } = event.target;
    const next = { ...values, [name]: value };
    const fieldResult = (name === "name" ? nameSchema : phoneSchema).safeParse({ [name]: value });
    setValues(next);
    setErrors(current => ({
      ...current,
      [name]: fieldResult.success ? undefined : fieldResult.error.issues[0]?.message,
    }));
    setSaved(false);
  }
  function cancel() { if (savingRef.current || !isDirty) return; setValues(baseline); setErrors({}); setSaveError(""); setSaved(false); }
  async function save(event) {
    event.preventDefault();
    if (savingRef.current || !isDirty) return;
    const result = schema.safeParse(values);
    if (!result.success) {
      setErrors(Object.fromEntries(result.error.issues.map(issue => [issue.path[0], issue.message])));
      return;
    }
    const changed = Object.fromEntries(Object.entries(result.data).filter(([key, value]) => value !== baseline[key]));
    if (!Object.keys(changed).length) return;
    savingRef.current = true;
    setSaving(true);
    setSaveError("");
    try {
      const updated = await updateProfile(changed);
      updateUser(updated);
      const savedValues = fields(updated);
      setBaseline(savedValues);
      setValues(savedValues);
      setSaved(true);
    } catch (failure) {
      const apiErrors = failure.response?.data?.errors;
      if (Array.isArray(apiErrors) && apiErrors.length) {
        setErrors(Object.fromEntries(apiErrors.filter(item => ["name", "phone", "bloodGroup"].includes(item.field)).map(item => [item.field, item.message])));
      }
      setSaveError(failure.response?.status === 403 ? "You do not have permission to update this profile." : failure.response ? "Profile could not be saved. Review the fields and try again." : "Connection lost. Check your network before trying again.");
    } finally { savingRef.current = false; setSaving(false); }
  }

  return <main className={styles.page}>
    <header className={styles.heading}><p className={styles.kicker}>ACCOUNT SETTINGS</p><h1>Profile</h1><p>Keep your details current so Bloodline can reach you when it matters.</p></header>
    <div className={styles.grid}>
      <aside className={styles.identity}>
        <span className={styles.avatar} aria-hidden="true">{initials}</span>
        <h2>{user.name || "Your account"}</h2>
        <p>{user.email}</p>
        <span className={styles.role}><FiShield aria-hidden="true" /> {user.role === "admin" ? "Administrator" : "Member"}</span>
      </aside>
      <section className={styles.panel} aria-labelledby="details-title">
        <div className={styles.panelHead}><FiUser aria-hidden="true" /><div><h2 id="details-title">Personal details</h2><p>Update the information linked to your account.</p></div></div>
        <form onSubmit={save} noValidate>
          <div className={styles.formGrid}>
            <label className={styles.field}>Full name<input name="name" autoComplete="name" value={values.name} onChange={change} aria-invalid={!!errors.name} aria-describedby={errors.name ? "profile-name-error" : undefined} />{errors.name && <span id="profile-name-error" className={styles.error}>{errors.name}</span>}</label>
            <label className={styles.field}>Phone number<input name="phone" type="tel" autoComplete="tel" value={values.phone} onChange={change} aria-invalid={!!errors.phone} aria-describedby={errors.phone ? "profile-phone-error" : undefined} />{errors.phone && <span id="profile-phone-error" className={styles.error}>{errors.phone}</span>}</label>
          </div>
          <section className={styles.accountInfo} aria-labelledby="account-info-title">
            <h3 id="account-info-title">Account information</h3>
            <p>Blood group and email cannot currently be edited.</p>
            <div className={styles.accountGrid}>
              <label className={styles.field}>Blood group<div className={styles.readOnlyField}><input value={user.bloodGroup || "—"} readOnly aria-label="Blood group" /><FiLock aria-hidden="true" /></div></label>
              <div className={styles.readOnly}><FiMail aria-hidden="true" /><div><strong>Email address</strong><span>{user.email || "—"}</span></div></div>
            </div>
          </section>
          {saveError && <p className={styles.saveError} role="alert">{saveError}</p>}
          {saved && <p className={styles.success} role="status">Your profile has been updated.</p>}
          <div className={styles.actions}><button type="button" className={styles.cancel} onClick={cancel} disabled={!isDirty || saving}>Cancel</button><button type="submit" className={styles.save} disabled={!isDirty || !validation.success || saving}>{saving ? "Saving..." : "Save changes"}</button></div>
        </form>
      </section>
    </div>
  </main>;
}
