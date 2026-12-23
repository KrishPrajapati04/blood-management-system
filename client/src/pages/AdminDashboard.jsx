import { useEffect, useState } from "react";
import { Link } from "react-router";
import { FiAlertTriangle, FiArrowRight, FiCheckCircle, FiClock, FiDroplet, FiLayers } from "react-icons/fi";
import { useAuth } from "../context/useAuth";
import { BLOOD_GROUPS, requestDate } from "../features/requests/options";
import { getAdminSummary, getRecentPendingRequests } from "../services/dashboardService";
import { ROUTES } from "../routes/routePaths";
import styles from "./AdminDashboard.module.css";

const statuses = [
  { key: "pendingRequests", label: "Pending", tone: "pending" },
  { key: "approvedRequests", label: "Approved", tone: "approved" },
  { key: "fulfilledRequests", label: "Fulfilled", tone: "fulfilled" },
  { key: "rejectedRequests", label: "Rejected", tone: "rejected" },
  { key: "cancelledRequests", label: "Cancelled", tone: "cancelled" },
];

export default function AdminDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      getAdminSummary({ signal: controller.signal }),
      getRecentPendingRequests({ signal: controller.signal }),
    ]).then(([summary, pending]) => {
      if (!controller.signal.aborted) setData({ summary, pending });
    }).catch(failure => {
      if (controller.signal.aborted) return;
      setError(failure.response?.status === 403
        ? "You do not have permission to view this dashboard."
        : failure.response ? "The operational overview could not be loaded. Please try again."
          : "Connection lost. Check your network and try again.");
    });
    return () => controller.abort();
  }, [user.id, revision]);

  const firstName = user.name?.trim().split(/\s+/)[0] || "Admin";
  const summary = data?.summary;
  const stockByGroup = new Map(summary?.stock.bloodGroups.map(item => [item.bloodGroup, item]) || []);
  const highestUnits = Math.max(1, ...(summary?.stock.bloodGroups.map(item => item.units) || [0]));
  const attention = summary?.stock.bloodGroups.filter(item => item.units <= item.minimumUnits) || [];
  const missing = BLOOD_GROUPS.filter(group => !stockByGroup.has(group));
  const cards = summary && [
    { label: "Available blood units", value: summary.stock.totalUnits, icon: FiDroplet, detail: "Across recorded blood groups" },
    { label: "Pending requests", value: summary.requests.pendingRequests, icon: FiClock, detail: `${summary.requests.urgentPendingRequests} urgent` },
    { label: "Fulfilled requests", value: summary.requests.fulfilledRequests, icon: FiCheckCircle, detail: "All-time fulfilled" },
    { label: "Low-stock groups", value: summary.stock.lowStockGroups, icon: FiAlertTriangle, detail: `${summary.stock.outOfStockGroups} out of stock` },
  ];

  return <div className={styles.page}>
    <header className={styles.intro}>
      <div><p className={styles.eyebrow}>OPERATIONS OVERVIEW</p><h2>Good to see you, {firstName}</h2><p>Monitor blood availability and incoming requests.</p></div>
      <div className={styles.quickLinks}><Link className={styles.secondary} to={ROUTES.adminRequests}>Manage requests <FiArrowRight aria-hidden="true" /></Link><Link className={styles.primary} to={ROUTES.adminStocks}>View inventory <FiArrowRight aria-hidden="true" /></Link></div>
    </header>

    {error ? <section className={styles.errorState} role="alert"><FiAlertTriangle aria-hidden="true" /><h3>Unable to load dashboard</h3><p>{error}</p><button onClick={() => { setError(""); setData(null); setRevision(value => value + 1); }}>Try again</button></section> :
      !data ? <div className={styles.skeletons} role="status" aria-label="Loading admin dashboard"><div /><div /><div /><div /></div> :
      <>
        <section className={styles.cards} aria-label="Operational summary">
          {cards.map(({ label, value, icon: Icon, detail }) => <article className={styles.card} key={label}><div className={styles.cardTop}><span>{label}</span><Icon aria-hidden="true" /></div><strong>{value}</strong><small>{detail}</small></article>)}
        </section>
        <div className={styles.visualGrid}>
          <section className={styles.panel} aria-labelledby="inventory-title">
            <div className={styles.panelHead}><div><h3 id="inventory-title">Blood inventory</h3><p>Units on hand by blood group</p></div><Link to={ROUTES.adminStocks}>View all <FiArrowRight aria-hidden="true" /></Link></div>
            <div className={styles.inventoryChart}>
              {BLOOD_GROUPS.map(group => {
                const stock = stockByGroup.get(group);
                const low = stock && stock.units <= stock.minimumUnits;
                return <div className={styles.chartRow} key={group}><strong>{group}</strong><div className={styles.barTrack} role="img" aria-label={stock ? `${group}: ${stock.units} units, minimum ${stock.minimumUnits}` : `${group}: no inventory record`}><span className={low ? styles.lowBar : styles.bar} style={{ width: stock ? `${(stock.units / highestUnits) * 100}%` : "0%" }} /></div><span>{stock ? stock.units : "No record"}</span></div>;
              })}
            </div>
          </section>
          <section className={styles.panel} aria-labelledby="status-title">
            <div className={styles.panelHead}><div><h3 id="status-title">Request status</h3><p>{summary.requests.totalRequests} requests across all statuses</p></div></div>
            {summary.requests.totalRequests === 0 ? <p className={styles.emptyText}>No requests yet. Status distribution will appear here.</p> :
              <div className={styles.statusChart}>{statuses.map(({ key, label, tone }) => <div className={styles.statusRow} key={key}><span className={`${styles.dot} ${styles[tone]}`} aria-hidden="true" /><span>{label}</span><div className={styles.statusTrack} aria-hidden="true"><span className={styles[tone]} style={{ width: `${summary.requests[key] / summary.requests.totalRequests * 100}%` }} /></div><strong>{summary.requests[key]}</strong></div>)}</div>}
          </section>
        </div>
        <div className={styles.bottomGrid}>
          <section className={styles.panel} aria-labelledby="alerts-title">
            <div className={styles.panelHead}><div><h3 id="alerts-title">Stock alerts</h3><p>Groups at or below their configured minimum</p></div></div>
            {attention.length === 0 && missing.length === 0 ? <div className={styles.empty}><FiCheckCircle aria-hidden="true" /><strong>Stock levels look healthy</strong><p>No groups are at or below their minimum.</p></div> :
              <div className={styles.alertList}>{attention.map(stock => <div className={styles.alertItem} key={stock.bloodGroup}><span className={styles.alertIcon}><FiAlertTriangle aria-hidden="true" /></span><div><strong>{stock.bloodGroup} {stock.units === 0 ? "out of stock" : "running low"}</strong><p>{stock.units} units available · Minimum {stock.minimumUnits}</p></div></div>)}{missing.map(group => <div className={styles.alertItem} key={group}><span className={styles.alertIcon}><FiLayers aria-hidden="true" /></span><div><strong>{group} has no inventory record</strong><p>Check the inventory page for details.</p></div></div>)}</div>}
          </section>
          <section className={styles.panel} aria-labelledby="pending-title">
            <div className={styles.panelHead}><div><h3 id="pending-title">Recent pending requests</h3><p>{summary.requests.urgentPendingRequests} urgent pending overall</p></div><Link to={ROUTES.adminRequests}>View all <FiArrowRight aria-hidden="true" /></Link></div>
            {data.pending.length === 0 ? <div className={styles.empty}><FiCheckCircle aria-hidden="true" /><strong>No pending requests</strong><p>New requests will appear here.</p></div> :
              <div className={styles.requestList}>{data.pending.map(request => <article className={styles.request} key={request._id}><span className={styles.requestGroup}>{request.bloodGroup}</span><div><strong>{request.patientName}</strong><p>{request.unitsRequested} unit{request.unitsRequested === 1 ? "" : "s"} · {requestDate(request.createdAt)}</p></div>{request.urgency === "URGENT" && <span className={styles.urgent}>Urgent</span>}</article>)}</div>}
          </section>
        </div>
      </>}
  </div>;
}
