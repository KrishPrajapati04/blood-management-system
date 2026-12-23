import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import { FiArrowRight, FiClipboard, FiSearch, FiX } from "react-icons/fi";
import { useAuth } from "../context/useAuth";
import { cancelBloodRequest, getMyRequests } from "../services/requestService";
import { requestDate, STATUSES } from "../features/requests/options";
import { ROUTES } from "../routes/routePaths";
import styles from "./MyRequests.module.css";

const label = value => value.charAt(0) + value.slice(1).toLowerCase();
const cancellable = status => status === "PENDING" || status === "APPROVED";

export default function MyRequests() {
  const { user } = useAuth();
  const location = useLocation();
  const [status, setStatus] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [cancelError, setCancelError] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [revision, setRevision] = useState(0);
  const cancelInFlight = useRef(false);
  const dialog = useRef(null);
  const detailsTrigger = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    getMyRequests({ page, limit: 10, status, signal: controller.signal }).then(result => {
      if (controller.signal.aborted) return;
      if (page > 1 && page > result.pagination.totalPages) {
        setPage(Math.max(1, result.pagination.totalPages));
        return;
      }
      setData(result);
    }).catch(failure => {
      if (controller.signal.aborted) return;
      setError(failure.response?.status === 403 ? "You do not have permission to view these requests." :
        failure.response ? "Your requests could not be loaded. Please try again." :
        "Connection lost. Please check your network and try again.");
    });
    return () => controller.abort();
  }, [page, status, revision, user.id]);

  useEffect(() => {
    if (!selected) return;
    dialog.current?.querySelector("button")?.focus();
    function onKey(event) {
      if (event.key === "Escape") setSelected(null);
      if (event.key !== "Tab") return;
      const controls = [...dialog.current.querySelectorAll("button, a")];
      const first = controls[0];
      const last = controls.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); detailsTrigger.current?.focus(); };
  }, [selected]);

  function changeStatus(event) {
    setStatus(event.target.value);
    setPage(1);
    setData(null);
    setError("");
    setSelected(null);
  }
  function changePage(next) {
    setPage(next);
    setData(null);
    setError("");
    setSelected(null);
  }
  async function confirmCancel() {
    if (cancelInFlight.current || !selected) return;
    cancelInFlight.current = true;
    setCancelling(true);
    setCancelError("");
    try {
      await cancelBloodRequest(selected._id);
      setSelected(null);
      setConfirming(false);
      setData(null);
      setRevision(value => value + 1);
    } catch (failure) {
      setCancelError(failure.response?.status === 409 ? "This request's status changed. Refresh your list and try again." :
        failure.response?.status === 403 ? "You do not have permission to cancel this request." :
        failure.response ? "The request could not be cancelled. Please try again." :
        "Connection lost. Please check your network before trying again.");
    } finally {
      cancelInFlight.current = false;
      setCancelling(false);
    }
  }

  const visible = data?.requests.filter(request =>
    [request.patientName, request.hospitalName, request.bloodGroup, request.status].some(value =>
      String(value || "").toLowerCase().includes(query.trim().toLowerCase())
    )
  ) || [];

  return <div className={styles.page}>
    <div inert={selected ? true : undefined}>
      <header className={styles.heading}>
        <div><p className={styles.kicker}>YOUR REQUESTS</p><h2>My requests</h2><p>Review the progress of every request you have made.</p></div>
        <Link className={styles.primary} to={ROUTES.requestBlood}>New request <FiArrowRight aria-hidden="true" /></Link>
      </header>
      {location.state?.created && <p className={styles.success} role="status">Your request was submitted successfully.</p>}
      <div className={styles.panel}>
        <div className={styles.toolbar}>
          <label className={styles.search}><FiSearch aria-hidden="true" /><span className={styles.srOnly}>Search this page</span><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search this page" /></label>
          <label className={styles.filter}>Status <select value={status} onChange={changeStatus}><option value="">All statuses</option>{STATUSES.map(value => <option key={value} value={value}>{label(value)}</option>)}</select></label>
        </div>
        {error ? <div className={styles.state} role="alert"><h3>Unable to load requests</h3><p>{error}</p><button onClick={() => { setError(""); setRevision(value => value + 1); }}>Try again</button></div> :
        !data ? <div className={styles.skeleton} role="status" aria-label="Loading requests"><div /><div /><div /></div> :
        visible.length === 0 ? <div className={styles.state}><FiClipboard aria-hidden="true" /><h3>{query ? "No matches on this page" : "No requests found"}</h3><p>{query ? "Try a different search or change the status filter." : "Your requests will appear here after you submit one."}</p>{!query && !status && <Link to={ROUTES.requestBlood}>Request blood</Link>}</div> :
        <div className={styles.list}>
          <div className={styles.columns}><span>Blood group</span><span>Units</span><span>Requested</span><span>Urgency</span><span>Status</span><span /></div>
          {visible.map(request => <article className={styles.item} key={request._id}>
            <div><small>Blood group</small><strong>{request.bloodGroup}</strong></div>
            <div><small>Units</small><span>{request.unitsRequested}</span></div>
            <div><small>Requested</small><span>{requestDate(request.createdAt)}</span></div>
            <div><small>Urgency</small><span>{label(request.urgency || "NORMAL")}</span></div>
            <div><small>Status</small><span className={`${styles.badge} ${styles[request.status?.toLowerCase()]}`}>{label(request.status)}</span></div>
            <button type="button" onClick={event => { detailsTrigger.current = event.currentTarget; setSelected(request); setConfirming(false); setCancelError(""); }}>View details</button>
          </article>)}
        </div>}
        {data && <div className={styles.pagination}><span>{data.pagination.total} request{data.pagination.total === 1 ? "" : "s"} · Page {page} of {Math.max(1, data.pagination.totalPages)}</span><div><button disabled={page <= 1} onClick={() => changePage(page - 1)}>Previous</button><button disabled={!data.pagination.hasNextPage} onClick={() => changePage(page + 1)}>Next</button></div></div>}
      </div>
    </div>
    {selected && <>
      <button type="button" className={styles.backdrop} aria-label="Close request details" onClick={() => setSelected(null)} />
      <aside className={styles.drawer} role="dialog" aria-modal="true" aria-label="Request details" ref={dialog}>
        <div className={styles.drawerHead}><div><p className={styles.kicker}>REQUEST DETAILS</p><h3>{selected.bloodGroup} blood request</h3></div><button type="button" aria-label="Close details" onClick={() => setSelected(null)}><FiX /></button></div>
        <dl className={styles.details}>
          <div><dt>Patient</dt><dd>{selected.patientName}</dd></div>
          <div><dt>Hospital</dt><dd>{selected.hospitalName}</dd></div>
          <div><dt>Blood group</dt><dd>{selected.bloodGroup}</dd></div>
          <div><dt>Units needed</dt><dd>{selected.unitsRequested}</dd></div>
          <div><dt>Urgency</dt><dd>{label(selected.urgency || "NORMAL")}</dd></div>
          <div><dt>Needed by</dt><dd>{requestDate(selected.neededBy)}</dd></div>
          <div><dt>Requested</dt><dd>{requestDate(selected.createdAt)}</dd></div>
          <div><dt>Status</dt><dd>{label(selected.status)}</dd></div>
        </dl>
        {selected.status === "REJECTED" && <section className={styles.rejectionReason} aria-labelledby="rejection-reason-title">
          <h4 id="rejection-reason-title">Reason for rejection</h4>
          <p>{selected.rejectionReason || "No rejection reason was recorded."}</p>
          <small>Visible to the requester</small>
        </section>}
        {cancelError && <p role="alert" className={styles.cancelError}>{cancelError}</p>}
        {cancellable(selected.status) && <div className={styles.drawerActions}>{confirming ? <>
          <p>Cancel this request? This action cannot be undone.</p>
          <button type="button" onClick={() => setConfirming(false)} disabled={cancelling}>Keep request</button>
          <button type="button" className={styles.danger} onClick={confirmCancel} disabled={cancelling}>{cancelling ? "Cancelling…" : "Confirm cancellation"}</button>
        </> : <button type="button" onClick={() => setConfirming(true)}>Cancel request</button>}</div>}
      </aside>
    </>}
  </div>;
}
