import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FiAlertTriangle, FiSearch, FiUsers, FiX } from "react-icons/fi";
import { useAuth } from "../context/useAuth";
import { getAdminUsers, updateAccountStatus } from "../services/userService";
import { requestDate } from "../features/requests/options";
import styles from "./AdminManagement.module.css";

const dateTime = value => value ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "—";

export default function ManageUsers() {
  const { user: admin } = useAuth();
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [isActive, setIsActive] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [selected, setSelected] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const panelRef = useRef(null);
  const triggerRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    getAdminUsers({ page, role, isActive, search, signal: controller.signal }).then(result => {
      if (controller.signal.aborted) return;
      if (page > 1 && page > result.pagination.totalPages) { setPage(Math.max(1, result.pagination.totalPages)); return; }
      setData(result);
    }).catch(failure => {
      if (controller.signal.aborted) return;
      setError(failure.response?.status === 403 ? "You do not have permission to view users." : failure.response ? "Users could not be loaded. Please try again." : "Connection lost. Check your network and try again.");
    });
    return () => controller.abort();
  }, [page, role, isActive, search, revision]);

  useEffect(() => {
    if (!selected) return;
    const panel = panelRef.current;
    panel.querySelector("button")?.focus();
    function onKey(event) {
      if (event.key === "Escape" && !savingRef.current) { if (confirming) setConfirming(false); else setSelected(null); return; }
      if (event.key !== "Tab") return;
      const controls = [...panel.querySelectorAll("button:not(:disabled)")];
      const first = controls[0], last = controls.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); triggerRef.current?.focus(); };
  }, [selected, confirming]);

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

  function applySearch(event) { event.preventDefault(); setSearch(searchInput.trim()); setPage(1); setData(null); setError(""); }
  function changeRole(event) { setRole(event.target.value); setPage(1); setData(null); setError(""); }
  function changeStatus(event) { setIsActive(event.target.value); setPage(1); setData(null); setError(""); }
  function clearFilters() {
    setSearchInput(""); setSearch(""); setRole(""); setIsActive("");
    setPage(1); setData(null); setError("");
  }
  function changePage(next) { setPage(next); setData(null); setError(""); }
  function openDetails(person, event) { triggerRef.current = event.currentTarget; setSelected(person); setConfirming(false); setActionError(""); }
  function close() { if (!savingRef.current) { if (confirming) setConfirming(false); else setSelected(null); } }
  async function confirmStatus() {
    if (!selected || savingRef.current || (selected.id === admin.id && selected.isActive)) return;
    savingRef.current = true; setSaving(true); setActionError("");
    try {
      await updateAccountStatus(selected.id, !selected.isActive);
      setNotice({ kind: "success", text: `${selected.name}'s account ${selected.isActive ? "deactivated" : "activated"}.` });
      setSelected(null); setConfirming(false); setData(null); setRevision(current => current + 1);
    } catch (failure) {
      const status = failure.response?.status;
      setActionError(status === 409 ? "This account cannot be deactivated. Refresh the list and try again." : status === 403 ? "You do not have permission to change this account." : failure.response ? "The account could not be updated. Please try again." : "Connection lost. Check your network before trying again.");
    } finally { savingRef.current = false; setSaving(false); }
  }

  const initials = selected?.name?.trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase()).join("") || "B";
  const filtersActive = Boolean(searchInput || search || role || isActive);

  return <div className={styles.page}>
    <div inert={selected ? true : undefined}>
      <header className={styles.heading}><p className={styles.kicker}>ADMIN OPERATIONS</p><h2>Manage users</h2><p>Review member accounts and manage access.</p></header>
      {notice && <p className={styles.noticeSuccess} role="status">{notice.text}</p>}
      <section className={styles.panel}>
        <div className={styles.filters}>
          <form className={styles.searchForm} onSubmit={applySearch}><label className={styles.search}><FiSearch aria-hidden="true" /><span className={styles.srOnly}>Search users</span><input value={searchInput} maxLength={100} onChange={event => setSearchInput(event.target.value)} placeholder="Search name or email" /></label><button type="submit">Search</button></form>
          <div className={styles.filterGroup}>
            <label>Role<select value={role} onChange={changeRole}><option value="">All roles</option><option value="user">Member</option><option value="admin">Administrator</option></select></label>
            <label>Account status<select value={isActive} onChange={changeStatus}><option value="">All statuses</option><option value="true">Active</option><option value="false">Inactive</option></select></label>
            {filtersActive && <button type="button" className={styles.clearFilters} onClick={clearFilters}>Clear filters</button>}
          </div>
        </div>
        {error ? <div className={styles.state} role="alert"><FiAlertTriangle aria-hidden="true" /><h3>Unable to load users</h3><p>{error}</p><button onClick={() => { setError(""); setRevision(current => current + 1); }}>Try again</button></div> :
          !data ? <div className={styles.skeleton} role="status" aria-label="Loading users"><div /><div /><div /></div> :
          data.users.length === 0 ? <div className={styles.state}><FiUsers aria-hidden="true" /><h3>No users found</h3><p>Try another search or filter.</p></div> :
          <div className={styles.tableScroll}><table><thead><tr><th>Name</th><th>Email</th><th>Blood group</th><th>Role</th><th>Status</th><th>Registered</th><th /></tr></thead><tbody>{data.users.map(person => <tr key={person.id}><td><strong>{person.name}</strong></td><td>{person.email}</td><td>{person.bloodGroup || "—"}</td><td>{person.role === "admin" ? "Administrator" : "Member"}</td><td><span className={`${styles.badge} ${person.isActive ? styles.active : styles.inactive}`}>{person.isActive ? "Active" : "Inactive"}</span></td><td>{requestDate(person.createdAt)}</td><td><button type="button" onClick={event => openDetails(person, event)}>View details</button></td></tr>)}</tbody></table></div>}
        {data && <div className={styles.pagination}><span>{data.pagination.total} user{data.pagination.total === 1 ? "" : "s"} · Page {page} of {Math.max(1, data.pagination.totalPages)}</span><div><button disabled={page <= 1} onClick={() => changePage(page - 1)}>Previous</button><button disabled={!data.pagination.hasNextPage} onClick={() => changePage(page + 1)}>Next</button></div></div>}
      </section>
    </div>
    {selected && createPortal(<><button type="button" className={styles.backdrop} tabIndex={-1} aria-hidden="true" onClick={close} /><aside className={confirming ? styles.confirmDialog : styles.userDrawer} role={confirming ? "alertdialog" : "dialog"} aria-modal="true" aria-label={confirming ? `${selected.isActive ? "Deactivate" : "Activate"} account` : "User details"} ref={panelRef}>
      <div className={styles.drawerHead}>
        {confirming ? <div><p className={styles.kicker}>CONFIRM ACTION</p><h3>{selected.name}</h3></div> :
          <div className={styles.userIdentity}><span className={styles.userAvatar} aria-hidden="true">{initials}</span><div><p className={styles.kicker}>ACCOUNT DETAILS</p><h3>{selected.name}</h3><span className={`${styles.badge} ${selected.isActive ? styles.active : styles.inactive}`}>{selected.isActive ? "Active" : "Inactive"}</span></div></div>}
        <button type="button" aria-label="Close" disabled={saving} onClick={close}><FiX aria-hidden="true" /></button>
      </div>
      {confirming ? <><p className={styles.confirmText}>{selected.isActive ? "Deactivate this account? The user will lose access until reactivated." : "Activate this account? The user will regain access."}</p>{actionError && <p className={styles.actionError} role="alert">{actionError}</p>}<div className={styles.actions}><button type="button" disabled={saving} onClick={() => setConfirming(false)}>Back</button><button type="button" className={selected.isActive ? styles.danger : styles.confirm} disabled={saving} onClick={confirmStatus}>{saving ? "Saving..." : selected.isActive ? "Confirm deactivation" : "Confirm activation"}</button></div></> :
        <><div className={styles.drawerBody}>
          <dl className={styles.details}><div><dt>Full name</dt><dd>{selected.name}</dd></div><div><dt>Email</dt><dd>{selected.email}</dd></div><div><dt>Phone</dt><dd>{selected.phone || "—"}</dd></div><div><dt>Blood group</dt><dd>{selected.bloodGroup || "—"}</dd></div><div><dt>Role</dt><dd>{selected.role === "admin" ? "Administrator" : "Member"}</dd></div><div><dt>Status</dt><dd>{selected.isActive ? "Active" : "Inactive"}</dd></div><div><dt>Registered</dt><dd>{dateTime(selected.createdAt)}</dd></div><div><dt>Last login</dt><dd>{dateTime(selected.lastLoginAt)}</dd></div></dl>
          <p className={styles.note}>Role and identity fields are managed by the backend and cannot be changed here.</p>
        </div>
        <div className={styles.drawerFooter}><div className={styles.actions}><button type="button" onClick={close}>Close</button><button type="button" className={selected.isActive ? styles.danger : styles.confirm} disabled={selected.id === admin.id && selected.isActive} onClick={() => { setConfirming(true); setActionError(""); }}>{selected.isActive ? "Deactivate account" : "Activate account"}</button></div></div></>}
    </aside></>, document.body)}
  </div>;
}
