import { useEffect, useRef, useState } from "react";
import { FiAlertTriangle, FiBell, FiCheck, FiCheckCircle, FiClipboard, FiDroplet, FiXCircle, FiZap } from "react-icons/fi";
import { Link } from "react-router";
import { useAuth } from "../context/useAuth";
import { getNotifications, getUnreadCount, markAllNotificationsRead, markNotificationRead } from "../services/notificationService";
import styles from "./Notifications.module.css";

const iconFor = {
  REQUEST_APPROVED: FiCheckCircle,
  REQUEST_REJECTED: FiXCircle,
  REQUEST_FULFILLED: FiDroplet,
  REQUEST_SUBMITTED: FiClipboard,
  URGENT_REQUEST_SUBMITTED: FiZap,
  REQUEST_CANCELLED: FiXCircle,
  STOCK_LOW: FiAlertTriangle,
  STOCK_OUT: FiDroplet,
};
const requestTypes = new Set(["REQUEST_SUBMITTED", "URGENT_REQUEST_SUBMITTED", "REQUEST_CANCELLED"]);
const stockTypes = new Set(["STOCK_LOW", "STOCK_OUT"]);
const dateFor = value => new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

export default function Notifications() {
  const { user } = useAuth();
  const isAdmin = user.role === "admin";
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [unreadCount, setUnreadCount] = useState(null);
  const busyRef = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    getNotifications({ page, isRead: filter === "unread" ? false : undefined, signal: controller.signal })
      .then(result => {
        if (controller.signal.aborted) return;
        if (page > 1 && page > result.pagination.totalPages) { setPage(Math.max(1, result.pagination.totalPages)); return; }
        setData(result);
      })
      .catch(failure => {
        if (controller.signal.aborted) return;
        setError(failure.response?.status === 403 ? "You do not have permission to view notifications." : failure.response ? "Notifications could not be loaded. Please try again." : "Connection lost. Check your network and try again.");
      });
    return () => controller.abort();
  }, [filter, page, revision]);

  useEffect(() => {
    let active = true;
    getUnreadCount().then(count => {
      if (active) setUnreadCount(count);
    }).catch(() => {
      if (active) setUnreadCount(null);
    });
    return () => { active = false; };
  }, [revision]);

  function changeFilter(next) { setFilter(next); setPage(1); setData(null); setError(""); setActionError(""); }
  function changePage(next) { setPage(next); setData(null); setError(""); }
  function refresh() { setData(null); setError(""); setRevision(value => value + 1); }
  async function run(action) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setActionError("");
    try {
      const count = await action();
      if (count > 0) {
        setUnreadCount(current => current === null ? null : Math.max(0, current - count));
        window.dispatchEvent(new Event("bloodline:notifications-read"));
      }
      refresh();
    } catch (failure) {
      setActionError(failure.response?.status === 403 ? "You do not have permission to update notifications." : failure.response ? "The update failed. Please try again." : "Connection lost. Check your network before trying again.");
    } finally { busyRef.current = false; setBusy(false); }
  }

  return <section className={styles.page}>
    <header className={styles.heading}>
      <div><p className={styles.kicker}>STAY INFORMED</p><h2>{isAdmin ? "Administrator notifications" : "Notifications"}</h2><p>{isAdmin ? "Review incoming requests and inventory alerts." : "Updates about your blood requests, all in one place."}</p></div>
      <button type="button" className={styles.markAll} disabled={busy || unreadCount === null || unreadCount === 0} onClick={() => run(markAllNotificationsRead)}><FiCheck aria-hidden="true" /> Mark all as read</button>
    </header>
    <div className={styles.panel}>
      <div className={styles.tabs} role="group" aria-label="Notification filter">
        <button type="button" className={filter === "all" ? styles.active : ""} aria-pressed={filter === "all"} onClick={() => changeFilter("all")}>All</button>
        <button type="button" className={filter === "unread" ? styles.active : ""} aria-pressed={filter === "unread"} onClick={() => changeFilter("unread")}>Unread</button>
      </div>
      {actionError && <p className={styles.actionError} role="alert">{actionError}</p>}
      {error ? <div className={styles.state} role="alert"><FiBell aria-hidden="true" /><h3>Unable to load notifications</h3><p>{error}</p><button onClick={refresh}>Try again</button></div> :
        !data ? <div className={styles.skeleton} role="status" aria-label="Loading notifications"><div /><div /><div /></div> :
        data.notifications.length === 0 ? <div className={styles.state}><FiBell aria-hidden="true" /><h3>{filter === "unread" ? "You're all caught up" : isAdmin ? "No administrator notifications yet" : "No notifications yet"}</h3><p>{filter === "unread" ? "Your unread updates will appear here." : isAdmin ? "Request and inventory updates will appear here." : "Updates about your requests will appear here."}</p></div> :
        <div className={styles.list}>{data.notifications.map(item => {
          const Icon = iconFor[item.type] || FiBell;
          const destination = isAdmin && requestTypes.has(item.type)
            ? "/admin/requests"
            : isAdmin && stockTypes.has(item.type)
              ? "/admin/stocks"
              : null;
          return <article className={`${styles.item} ${!item.isRead ? styles.unread : ""}`} key={item._id}>
            <span className={`${styles.icon} ${styles[item.type?.toLowerCase()] || ""}`}><Icon aria-hidden="true" /></span>
            <div className={styles.content}><div className={styles.titleRow}>{destination ? <Link to={destination}><h3>{item.title}</h3></Link> : <h3>{item.title}</h3>}{!item.isRead && <span className={styles.dot} aria-label="Unread" />}</div><p>{item.message}</p><time dateTime={item.createdAt}>{dateFor(item.createdAt)}</time></div>
            {!item.isRead && <button className={styles.readButton} disabled={busy} onClick={() => run(async () => { await markNotificationRead(item._id); return 1; })}>Mark as read</button>}
          </article>;
        })}</div>}
      {data && data.pagination.totalPages > 1 && <nav className={styles.pagination} aria-label="Notification pages"><span>Page {page} of {data.pagination.totalPages}</span><div><button disabled={page <= 1} onClick={() => changePage(page - 1)}>Previous</button><button disabled={!data.pagination.hasNextPage} onClick={() => changePage(page + 1)}>Next</button></div></nav>}
    </div>
  </section>;
}
