import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FiAlertTriangle, FiClipboard, FiSearch, FiX } from "react-icons/fi";
import { BLOOD_GROUPS, STATUSES, URGENCIES, requestDate } from "../features/requests/options";
import { approveBloodRequest, fulfillBloodRequest, getAdminRequests, rejectBloodRequest } from "../services/requestService";
import { getStocks } from "../services/stockService";
import styles from "./AdminManagement.module.css";

const label = value => value ? value.charAt(0).toUpperCase() + value.slice(1).toLowerCase() : "—";
const dateTime = value => value ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "—";
const actionsFor = status => status === "PENDING" ? ["approve", "reject"] : status === "APPROVED" ? ["fulfill"] : [];

export default function ManageRequests() {
  const [filters, setFilters] = useState({ status: "", urgency: "", bloodGroup: "" });
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [stocks, setStocks] = useState(null);
  const [stockError, setStockError] = useState(false);
  const [selected, setSelected] = useState(null);
  const [action, setAction] = useState(null);
  const [note, setNote] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const panelRef = useRef(null);
  const triggerRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    getAdminRequests({ ...filters, page, signal: controller.signal }).then(result => {
      if (controller.signal.aborted) return;
      if (page > 1 && page > result.pagination.totalPages) { setPage(Math.max(1, result.pagination.totalPages)); return; }
      setData(result);
    }).catch(failure => {
      if (controller.signal.aborted) return;
      setError(failure.response?.status === 403 ? "You do not have permission to view requests." : failure.response ? "Requests could not be loaded. Please try again." : "Connection lost. Check your network and try again.");
    });
    return () => controller.abort();
  }, [filters, page, revision]);

  useEffect(() => {
    const controller = new AbortController();
    getStocks({ signal: controller.signal }).then(result => { if (!controller.signal.aborted) { setStocks(result); setStockError(false); } })
      .catch(() => { if (!controller.signal.aborted) setStockError(true); });
    return () => controller.abort();
  }, [revision]);

  useEffect(() => {
    if (!selected) return;
    const panel = panelRef.current;
    (panel.querySelector("[data-autofocus]") || panel.querySelector("button"))?.focus();
    function onKey(event) {
      if (event.key === "Escape" && !savingRef.current) { if (action) setAction(null); else setSelected(null); return; }
      if (event.key !== "Tab") return;
      const controls = [...panel.querySelectorAll("button:not(:disabled), textarea:not(:disabled)")];
      const first = controls[0], last = controls.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); triggerRef.current?.focus(); };
  }, [selected, action]);

  useEffect(() => {
    if (!selected) return;
    const body = document.body;
    const scrollY = window.scrollY;
    const previous = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      overflow: body.style.overflow,
    };
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    body.style.overflow = "hidden";
    return () => {
      Object.assign(body.style, previous);
      if (window.scrollY !== scrollY) window.scrollTo(0, scrollY);
    };
  }, [selected]);

  function changeFilter(event) {
    setFilters(current => ({ ...current, [event.target.name]: event.target.value }));
    setPage(1); setData(null); setError("");
  }
  function clearFilters() {
    setQuery(""); setFilters({ status: "", urgency: "", bloodGroup: "" });
    setPage(1); setData(null); setError("");
  }
  function changePage(next) { setPage(next); setData(null); setError(""); }
  function openDetails(request, event) { triggerRef.current = event.currentTarget; setSelected(request); setAction(null); setActionError(""); }
  function chooseAction(kind) { setAction(kind); setNote(""); setActionError(""); }
  function close() { if (!savingRef.current) { if (action) setAction(null); else setSelected(null); } }
  function refresh() { setData(null); setStocks(null); setRevision(current => current + 1); }
  async function submit(event) {
    event.preventDefault();
    if (!selected || !action || savingRef.current || !actionsFor(selected.status).includes(action)) return;
    if (action === "fulfill" && available !== undefined && available < selected.unitsRequested) return;
    if (action === "reject" && (note.trim().length < 3 || note.trim().length > 500)) {
      setActionError("Enter a rejection reason between 3 and 500 characters.");
      return;
    }
    savingRef.current = true; setSaving(true); setActionError("");
    try {
      if (action === "approve") await approveBloodRequest(selected._id);
      else if (action === "reject") await rejectBloodRequest(selected._id, note.trim());
      else await fulfillBloodRequest(selected._id);
      setNotice({ kind: "success", text: `Request ${action === "fulfill" ? "fulfilled" : action === "approve" ? "approved" : "rejected"} successfully.` });
      setSelected(null); setAction(null); refresh();
    } catch (failure) {
      const status = failure.response?.status;
      const message = failure.response?.data?.message || "";
      if (status === 409 || status === 404) {
        setNotice({ kind: "error", text: /insufficient/i.test(message) ? "Insufficient stock to fulfill this request. Inventory and requests have been refreshed." : "This request changed or is no longer available. The list has been refreshed." });
        setSelected(null); setAction(null); refresh();
      } else {
        setActionError(status === 403 ? "You do not have permission to update this request." : failure.response ? "The request could not be updated. Please try again." : "Connection lost. Check your network before trying again.");
      }
    } finally { savingRef.current = false; setSaving(false); }
  }

  const visible = data?.requests.filter(request =>
    [request.patientName, request.hospitalName, request.requester?.name, request.requester?.email].some(value => String(value || "").toLowerCase().includes(query.trim().toLowerCase()))
  ) || [];
  const stock = stocks?.find(item => item.bloodGroup === selected?.bloodGroup);
  const available = stock?.units;
  const insufficient = selected?.status === "APPROVED" && available !== undefined && available < selected.unitsRequested;
  const filtersActive = Boolean(query || filters.status || filters.urgency || filters.bloodGroup);
  return <div className={styles.page}>
    <div inert={selected ? true : undefined}>
      <header className={styles.heading}><p className={styles.kicker}>ADMIN OPERATIONS</p><h2>Blood requests</h2><p>Review incoming requests and manage their progress.</p></header>
      {notice && <p className={notice.kind === "error" ? styles.noticeError : styles.noticeSuccess} role={notice.kind === "error" ? "alert" : "status"}>{notice.text}</p>}
      <section className={styles.panel}>
        <div className={styles.filters}>
          <div className={styles.search}><FiSearch aria-hidden="true" /><label className={styles.srOnly} htmlFor="request-page-search">Search this page</label><input id="request-page-search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search this page" />{query && <button type="button" className={styles.clearSearch} aria-label="Clear search" onClick={() => setQuery("")}><FiX aria-hidden="true" /></button>}</div>
          <div className={styles.filterGroup}>
            <label>Status<select name="status" value={filters.status} onChange={changeFilter}><option value="">All statuses</option>{STATUSES.map(item => <option key={item} value={item}>{label(item)}</option>)}</select></label>
            <label>Urgency<select name="urgency" value={filters.urgency} onChange={changeFilter}><option value="">Any urgency</option>{URGENCIES.map(item => <option key={item} value={item}>{label(item)}</option>)}</select></label>
            <label>Blood group<select name="bloodGroup" value={filters.bloodGroup} onChange={changeFilter}><option value="">All groups</option>{BLOOD_GROUPS.map(group => <option key={group} value={group}>{group}</option>)}</select></label>
            {filtersActive && <button type="button" className={styles.clearFilters} onClick={clearFilters}>Clear filters</button>}
          </div>
        </div>
        {error ? <div className={styles.state} role="alert"><FiAlertTriangle aria-hidden="true" /><h3>Unable to load requests</h3><p>{error}</p><button onClick={() => { setError(""); setRevision(current => current + 1); }}>Try again</button></div> :
          !data ? <div className={styles.skeleton} role="status" aria-label="Loading requests"><div /><div /><div /></div> :
          visible.length === 0 ? <div className={styles.state}><FiClipboard aria-hidden="true" /><h3>{query ? "No matches on this page" : "No requests found"}</h3><p>Try changing your filters or search.</p></div> :
          <div className={styles.tableScroll}><table><thead><tr><th>Patient</th><th>Hospital</th><th>Blood group</th><th>Units</th><th>Needed by</th><th>Urgency</th><th>Status</th><th /></tr></thead><tbody>{visible.map(request => <tr key={request._id}><td><strong>{request.patientName}</strong></td><td>{request.hospitalName}</td><td>{request.bloodGroup}</td><td>{request.unitsRequested}</td><td>{requestDate(request.neededBy)}</td><td><span className={request.urgency === "URGENT" ? styles.urgent : styles.normal}>{label(request.urgency)}</span></td><td><span className={`${styles.badge} ${styles[request.status?.toLowerCase()]}`}>{label(request.status)}</span></td><td><button type="button" onClick={event => openDetails(request, event)}>View details</button></td></tr>)}</tbody></table></div>}
        {data && <div className={styles.pagination}><span>{data.pagination.total} request{data.pagination.total === 1 ? "" : "s"} · Page {page} of {Math.max(1, data.pagination.totalPages)}</span><div><button disabled={page <= 1} onClick={() => changePage(page - 1)}>Previous</button><button disabled={!data.pagination.hasNextPage} onClick={() => changePage(page + 1)}>Next</button></div></div>}
      </section>
    </div>
    {selected && createPortal(<><button type="button" className={styles.backdrop} tabIndex={-1} aria-hidden="true" onClick={close} /><aside className={action ? styles.confirmDialog : styles.requestDrawer} role={action ? "alertdialog" : "dialog"} aria-modal="true" aria-label={action ? `${label(action)} request` : "Request details"} ref={panelRef}>
      <div className={styles.drawerHead}><div><p className={styles.kicker}>{action ? "CONFIRM ACTION" : "REQUEST DETAILS"}</p><h3>{action ? `${label(action)} request` : selected.patientName}</h3></div><button type="button" aria-label="Close" disabled={saving} onClick={close}><FiX aria-hidden="true" /></button></div>
      {action ? <form onSubmit={submit} noValidate>
        <p className={styles.confirmText}>{action === "approve" ? "Approve this pending request? Approval records the decision and notifies the requester. Inventory is not deducted." : action === "reject" ? "Reject this pending request? The requester will be notified." : "Fulfill this approved request? The backend will deduct stock and record a movement in one transaction."}</p>
        {action === "fulfill" && <p className={available === undefined || available < selected.unitsRequested ? styles.stockWarning : styles.stockInfo}>{available === undefined ? "Inventory information is unavailable. The server will check stock." : `${available} ${selected.bloodGroup} units available · ${selected.unitsRequested} requested`}{available !== undefined && available < selected.unitsRequested ? " · Insufficient stock" : ""}</p>}
        {action === "reject" && <label className={styles.noteField}>Rejection reason (visible to requester)<textarea data-autofocus value={note} maxLength={500} onChange={event => { setNote(event.target.value); setActionError(""); }} placeholder="Explain why this request cannot be approved" /></label>}
        {actionError && <p className={styles.actionError} role="alert">{actionError}</p>}
        <div className={styles.actions}><button type="button" onClick={() => setAction(null)} disabled={saving}>Back</button><button type="submit" className={action === "reject" ? styles.danger : styles.confirm} disabled={saving || (action === "fulfill" && insufficient)}>{saving ? "Saving..." : `Confirm ${action}`}</button></div>
      </form> : <>
        <div className={styles.drawerBody}>
        <dl className={styles.details}>
          <div><dt>Patient</dt><dd>{selected.patientName}</dd></div><div><dt>Requester</dt><dd>{selected.requester?.name || "—"}</dd></div><div><dt>Hospital</dt><dd>{selected.hospitalName}</dd></div><div><dt>Blood group</dt><dd>{selected.bloodGroup}</dd></div><div><dt>Requested units</dt><dd>{selected.unitsRequested}</dd></div><div><dt>Available units</dt><dd>{stock ? stock.units : stockError ? "Unavailable" : "Loading..."}</dd></div><div><dt>Urgency</dt><dd>{label(selected.urgency)}</dd></div><div><dt>Status</dt><dd>{label(selected.status)}</dd></div><div><dt>Needed by</dt><dd>{requestDate(selected.neededBy)}</dd></div><div><dt>Requested</dt><dd>{dateTime(selected.createdAt)}</dd></div>
        </dl>
        <h4 className={styles.subheading}>Request history</h4><ol className={styles.timeline}><li>Submitted · {dateTime(selected.createdAt)}</li>{selected.reviewedAt && <li>{selected.status === "REJECTED" ? "Rejected" : "Reviewed"} by {selected.reviewedBy?.name || "administrator"} · {dateTime(selected.reviewedAt)}</li>}{selected.fulfilledAt && <li>Fulfilled · {dateTime(selected.fulfilledAt)}</li>}{selected.cancelledAt && <li>Cancelled · {dateTime(selected.cancelledAt)}</li>}</ol>
        {selected.adminNote && <p className={styles.note}>Admin note: {selected.adminNote}</p>}{selected.cancellationReason && <p className={styles.note}>Cancellation reason: {selected.cancellationReason}</p>}
        </div>
        <div className={styles.drawerFooter}>
          <p className={insufficient ? styles.stockWarning : styles.stockInfo}>{available === undefined ? "Inventory information is unavailable. The server will check stock." : `${available} ${selected.bloodGroup} units available · ${selected.unitsRequested} requested`}{insufficient ? " · Restock before fulfillment." : ""}</p>
          <div className={styles.actions}>{actionsFor(selected.status).map(kind => <button type="button" key={kind} className={kind === "reject" ? styles.danger : styles.confirm} disabled={kind === "fulfill" && insufficient} onClick={() => chooseAction(kind)}>{label(kind)}</button>)}</div>
        </div>
      </>}
    </aside></>, document.body)}
  </div>;
}
