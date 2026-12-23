import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { FiArrowRight, FiDroplet } from "react-icons/fi";
import { createBloodRequest } from "../services/requestService";
import { BLOOD_GROUPS, URGENCIES } from "../features/requests/options";
import { ROUTES } from "../routes/routePaths";
import styles from "./RequestBlood.module.css";

const initial = { patientName: "", bloodGroup: "", unitsRequested: "", urgency: "NORMAL", hospitalName: "", neededBy: "" };

function validate(values) {
  const errors = {};
  const name = values.patientName.trim();
  const hospital = values.hospitalName.trim();
  const units = Number(values.unitsRequested);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (name.length < 2 || name.length > 80) errors.patientName = "Enter a patient name of 2–80 characters.";
  if (!BLOOD_GROUPS.includes(values.bloodGroup)) errors.bloodGroup = "Select a blood group.";
  if (!Number.isInteger(units) || units <= 0) errors.unitsRequested = "Enter a whole number greater than zero.";
  if (!URGENCIES.includes(values.urgency)) errors.urgency = "Select an urgency.";
  if (hospital.length < 2 || hospital.length > 120) errors.hospitalName = "Enter a hospital name of 2–120 characters.";
  const date = new Date(values.neededBy + "T00:00:00");
  if (!values.neededBy || Number.isNaN(date.getTime()) || date < today) errors.neededBy = "Choose today or a future date.";
  return errors;
}

export default function RequestBlood() {
  const navigate = useNavigate();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const sending = useRef(false);
  const today = new Date();
  const minDate = [today.getFullYear(), String(today.getMonth() + 1).padStart(2, "0"), String(today.getDate()).padStart(2, "0")].join("-");

  function update(event) {
    const { name, value } = event.target;
    setValues(current => ({ ...current, [name]: value }));
    setErrors(current => ({ ...current, [name]: undefined }));
    setError("");
  }

  async function submit(event) {
    event.preventDefault();
    if (sending.current) return;
    const nextErrors = validate(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      document.getElementById("request-" + Object.keys(nextErrors)[0])?.focus();
      return;
    }
    sending.current = true;
    setPending(true);
    setError("");
    try {
      await createBloodRequest({
        patientName: values.patientName.trim(),
        bloodGroup: values.bloodGroup,
        unitsRequested: Number(values.unitsRequested),
        urgency: values.urgency,
        hospitalName: values.hospitalName.trim(),
        neededBy: values.neededBy,
      });
      navigate(ROUTES.myRequests, { state: { created: true } });
    } catch (failure) {
      const issues = failure.response?.data?.errors;
      if (Array.isArray(issues)) {
        const mapped = {};
        for (const issue of issues) {
          if (Object.hasOwn(initial, issue.field)) mapped[issue.field] = issue.message;
        }
        setErrors(mapped);
      }
      setError(failure.response?.status === 429 ? "Too many attempts. Please wait before trying again." :
        failure.response?.status === 403 ? "You do not have permission to create requests." :
        failure.response ? "Your request could not be submitted. Check the details and try again." :
        "Connection lost. Please check your network and try again.");
    } finally {
      sending.current = false;
      setPending(false);
    }
  }

  function field(name, label, control) {
    return <div className={styles.field}>
      <label htmlFor={"request-" + name}>{label}</label>
      {control}
      {errors[name] && <p id={"request-" + name + "-error"} className={styles.fieldError} role="alert">{errors[name]}</p>}
    </div>;
  }
  const attrs = name => ({ id: "request-" + name, name, value: values[name], onChange: update, disabled: pending,
    "aria-invalid": Boolean(errors[name]), "aria-describedby": errors[name] ? "request-" + name + "-error" : undefined });

  return <div className={styles.page}>
    <header className={styles.heading}>
      <p className={styles.kicker}>NEW REQUEST</p>
      <h2>Request blood</h2>
      <p>Tell us what is needed so your request can be reviewed.</p>
    </header>
    <div className={styles.panel}>
      <form onSubmit={submit} noValidate aria-busy={pending}>
        {error && <p className={styles.alert} role="alert">{error}</p>}
        {field("patientName", "Patient name", <input {...attrs("patientName")} autoComplete="name" maxLength={80} placeholder="Full name of the patient" />)}
        <div className={styles.row}>
          {field("bloodGroup", "Blood group", <select {...attrs("bloodGroup")}><option value="">Select group</option>{BLOOD_GROUPS.map(group => <option key={group}>{group}</option>)}</select>)}
          {field("unitsRequested", "Units needed", <input {...attrs("unitsRequested")} type="number" min="1" step="1" inputMode="numeric" placeholder="e.g. 2" />)}
        </div>
        <div className={styles.row}>
          {field("urgency", "Urgency", <select {...attrs("urgency")}>{URGENCIES.map(value => <option key={value} value={value}>{value === "NORMAL" ? "Normal" : "Urgent"}</option>)}</select>)}
          {field("neededBy", "Needed by", <input {...attrs("neededBy")} type="date" min={minDate} />)}
        </div>
        {field("hospitalName", "Hospital name", <input {...attrs("hospitalName")} maxLength={120} placeholder="Hospital or care centre" />)}
        <div className={styles.actions}><Link to={ROUTES.myRequests}>Back to my requests</Link><button type="submit" disabled={pending}><FiDroplet aria-hidden="true" />{pending ? "Submitting…" : "Submit request"}<FiArrowRight aria-hidden="true" /></button></div>
      </form>
    </div>
  </div>;
}
