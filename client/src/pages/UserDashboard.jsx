import { useEffect, useState } from "react";
import { Link } from "react-router";
import { FiArrowRight, FiClipboard, FiClock, FiCheckCircle, FiDroplet } from "react-icons/fi";
import { useAuth } from "../context/useAuth";
import { getMyRequests } from "../services/requestService";
import { ROUTES } from "../routes/routePaths";
import styles from "./UserDashboard.module.css";

const statuses = [
  { value: "PENDING", label: "Pending", tone: "pending" },
  { value: "APPROVED", label: "Approved", tone: "approved" },
  { value: "FULFILLED", label: "Fulfilled", tone: "fulfilled" },
  { value: "REJECTED", label: "Rejected", tone: "rejected" },
  { value: "CANCELLED", label: "Cancelled", tone: "cancelled" },
];

function displayDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" }).format(date);
}

export default function UserDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      getMyRequests({ limit: 5, signal: controller.signal }),
      ...statuses.map(({ value }) => getMyRequests({ limit: 1, status: value, signal: controller.signal })),
    ]).then(([recent, ...counts]) => {
      if (controller.signal.aborted) return;
      setData({
        recent: recent.requests,
        total: recent.pagination.total,
        counts: Object.fromEntries(statuses.map(({ value }, index) => [value, counts[index].pagination.total])),
      });
    }).catch(failure => {
      if (controller.signal.aborted) return;
      setError(failure.response?.status === 403
        ? "You do not have permission to view these requests."
        : failure.response ? "Your requests could not be loaded. Please try again." : "Connection lost. Please check your network and try again.");
    });
    return () => controller.abort();
  }, [user.id, revision]);

  const firstName = user.name?.trim().split(/\s+/)[0] || "there";
  const cards = data && [
    { label: "Total requests", value: data.total, icon: FiClipboard },
    { label: "Pending", value: data.counts.PENDING, icon: FiClock },
    { label: "Approved", value: data.counts.APPROVED, icon: FiCheckCircle },
    { label: "Fulfilled", value: data.counts.FULFILLED, icon: FiDroplet },
  ];

  return (
    <div className={styles.page}>
      <header className={styles.intro}>
        <div>
          <p className={styles.eyebrow}>YOUR OVERVIEW</p>
          <h2>Welcome back, {firstName}</h2>
          <p>Keep track of your blood requests in one place.</p>
        </div>
        <Link className={styles.primary} to={ROUTES.requestBlood}><FiDroplet aria-hidden="true" /> Request blood <FiArrowRight aria-hidden="true" /></Link>
      </header>

      {error ? <section className={styles.message} role="alert"><h3>Unable to load requests</h3><p>{error}</p><button onClick={() => { setError(""); setData(null); setRevision(value => value + 1); }}>Try again</button></section> :
      !data ? <div className={styles.skeletons} role="status" aria-label="Loading your requests"><div /><div /><div /><div /></div> :
      <>
        <section className={styles.cards} aria-label="Request summary">
          {cards.map(({ label, value, icon: Icon }) => <article className={styles.card} key={label}><div className={styles.cardTop}><span>{label}</span><Icon aria-hidden="true" /></div><strong>{value}</strong></article>)}
        </section>

        <section className={styles.panel} aria-labelledby="status-heading">
          <div className={styles.panelHeading}><div><h3 id="status-heading">Request status</h3><p>All your requests, by current status</p></div></div>
          {data.total === 0 ? <p className={styles.emptySmall}>No requests yet. Your status breakdown will appear here.</p> :
          <div className={styles.distribution}>
            {statuses.map(({ value, label, tone }) => <div className={styles.statusRow} key={value}>
              <span className={`${styles.dot} ${styles[tone]}`} aria-hidden="true" />
              <span>{label}</span>
              <div className={styles.track} aria-hidden="true"><div className={styles[tone]} style={{ width: `${(data.counts[value] / data.total) * 100}%` }} /></div>
              <strong>{data.counts[value]}</strong>
            </div>)}
          </div>}
        </section>

        <section className={styles.panel} aria-labelledby="recent-heading">
          <div className={styles.panelHeading}><div><h3 id="recent-heading">Recent requests</h3><p>Your latest blood requests</p></div><Link to={ROUTES.myRequests}>View all <FiArrowRight aria-hidden="true" /></Link></div>
          {data.recent.length === 0 ? <div className={styles.empty}><FiClipboard aria-hidden="true" /><h4>No requests yet</h4><p>When you request blood, it will appear here.</p><Link to={ROUTES.requestBlood}>Create a request</Link></div> :
          <div className={styles.tableWrap}><table><thead><tr><th>Blood group</th><th>Units</th><th>Date</th><th>Status</th></tr></thead><tbody>{data.recent.map(request => {
            const status = statuses.find(item => item.value === request.status);
            return <tr key={request._id}><td><strong>{request.bloodGroup}</strong></td><td>{request.unitsRequested}</td><td>{displayDate(request.createdAt)}</td><td><span className={`${styles.badge} ${styles[status?.tone || "cancelled"]}`}>{status?.label || request.status}</span></td></tr>;
          })}</tbody></table></div>}
        </section>
      </>}
    </div>
  );
}
