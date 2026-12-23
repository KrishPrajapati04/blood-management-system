import { useEffect, useRef, useState } from "react";
import { FiActivity, FiAlertTriangle, FiEdit2, FiPlus, FiX } from "react-icons/fi";
import { BLOOD_GROUPS } from "../features/requests/options";
import { getStockMovements, getStocks, restockBlood, updateMinimumUnits } from "../services/stockService";
import styles from "./ManageStock.module.css";

const types = ["RESTOCK", "REQUEST_FULFILLMENT", "ADJUSTMENT"];
const directions = ["IN", "OUT"];
const label = value => value.replaceAll("_", " ").toLowerCase().replace(/^./, letter => letter.toUpperCase());
const dateTime = value => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
};
const previousBalance = movement => movement.direction === "IN"
  ? movement.balanceAfter - movement.units
  : movement.balanceAfter + movement.units;
const stockStatus = stock => stock.units === 0 ? "out" : stock.units <= stock.minimumUnits ? "low" : "available";
const stockLabel = status => status === "out" ? "Out of Stock" : status === "low" ? "Low Stock" : "Available";

export default function ManageStock() {
  const [stocks, setStocks] = useState(null);
  const [stockError, setStockError] = useState("");
  const [stockRevision, setStockRevision] = useState(0);
  const [history, setHistory] = useState(null);
  const [historyError, setHistoryError] = useState("");
  const [historyRevision, setHistoryRevision] = useState(0);
  const [filters, setFilters] = useState({ bloodGroup: "", type: "", direction: "" });
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState(null);
  const [value, setValue] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState("");
  const savingRef = useRef(false);
  const dialogRef = useRef(null);
  const triggerRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    getStocks({ signal: controller.signal }).then(result => {
      if (!controller.signal.aborted) setStocks(result);
    }).catch(failure => {
      if (controller.signal.aborted) return;
      setStockError(failure.response?.status === 403 ? "You do not have permission to view inventory." : failure.response ? "Inventory could not be loaded. Please try again." : "Connection lost. Check your network and try again.");
    });
    return () => controller.abort();
  }, [stockRevision]);

  useEffect(() => {
    const controller = new AbortController();
    getStockMovements({ ...filters, page, signal: controller.signal }).then(result => {
      if (controller.signal.aborted) return;
      if (page > 1 && page > result.pagination.totalPages) { setPage(Math.max(1, result.pagination.totalPages)); return; }
      setHistory(result);
    }).catch(failure => {
      if (controller.signal.aborted) return;
      setHistoryError(failure.response?.status === 403 ? "You do not have permission to view stock history." : failure.response ? "Movement history could not be loaded. Please try again." : "Connection lost. Check your network and try again.");
    });
    return () => controller.abort();
  }, [filters, page, historyRevision]);

  useEffect(() => {
    if (!dialog) return;
    const panel = dialogRef.current;
    (panel.querySelector("input") || panel.querySelector("button"))?.focus();
    function onKey(event) {
      if (event.key === "Escape" && !savingRef.current) { setDialog(null); return; }
      if (event.key !== "Tab") return;
      const controls = [...panel.querySelectorAll("button:not(:disabled), input:not(:disabled)")];
      const first = controls[0];
      const last = controls.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); triggerRef.current?.focus(); };
  }, [dialog]);

  function changeFilter(event) {
    setFilters(current => ({ ...current, [event.target.name]: event.target.value }));
    setPage(1); setHistory(null); setHistoryError("");
  }
  function changePage(next) { setPage(next); setHistory(null); setHistoryError(""); }
  function openDialog(kind, item, event) {
    triggerRef.current = event.currentTarget;
    setDialog({ kind, item });
    setValue(kind === "threshold" ? String(item.minimumUnits) : "");
    setFormError("");
  }
  function closeDialog() { if (!savingRef.current) setDialog(null); }
  function refresh() {
    setStocks(null); setStockError(""); setStockRevision(current => current + 1);
    setHistory(null); setHistoryError(""); setHistoryRevision(current => current + 1);
  }
  const number = Number(value);
  const validNumber = value.trim() !== "" && Number.isSafeInteger(number) &&
    (dialog?.kind === "restock" ? number > 0 : number >= 0);
  const unchanged = dialog?.kind === "threshold" && validNumber && number === dialog.item.minimumUnits;
  async function submit(event) {
    event.preventDefault();
    if (!dialog || savingRef.current) return;
    if (!validNumber) {
      setFormError(dialog.kind === "restock" ? "Enter a positive whole number of units." : "Enter a whole number of zero or more.");
      return;
    }
    if (unchanged) return;
    savingRef.current = true;
    setSaving(true);
    setFormError("");
    try {
      if (dialog.kind === "restock") await restockBlood(dialog.item.bloodGroup, number);
      else await updateMinimumUnits(dialog.item.bloodGroup, number);
      setSuccess(`${dialog.item.bloodGroup} ${dialog.kind === "restock" ? "stock was replenished" : "minimum threshold was updated"}.`);
      setDialog(null);
      refresh();
    } catch (failure) {
      setFormError(failure.response?.data?.errors?.[0]?.message || (failure.response?.status === 404
        ? "This stock record is no longer available. Refresh inventory and try again."
        : failure.response ? "The update could not be saved. Please try again." : "Connection lost. Check your network before trying again."));
    } finally { savingRef.current = false; setSaving(false); }
  }

  const byGroup = new Map(stocks?.map(stock => [stock.bloodGroup, stock]) || []);

  return <div className={styles.page}>
    <header className={styles.heading}><div><p className={styles.kicker}>ADMIN INVENTORY</p><h2>Blood inventory</h2><p>Monitor availability, maintain thresholds and review every stock movement.</p></div></header>
    {success && <p className={styles.success} role="status">{success}</p>}
    {stockError ? <section className={styles.state} role="alert"><FiAlertTriangle aria-hidden="true" /><h3>Unable to load inventory</h3><p>{stockError}</p><button onClick={() => { setStockError(""); setStockRevision(current => current + 1); }}>Try again</button></section> :
      !stocks ? <div className={styles.skeletonGrid} role="status" aria-label="Loading inventory">{BLOOD_GROUPS.map(group => <div key={group} />)}</div> :
      <section className={styles.cards} aria-label="Blood group inventory">{BLOOD_GROUPS.map(group => {
        const stock = byGroup.get(group);
        const status = stock ? stockStatus(stock) : null;
        return <article className={styles.card} key={group}>
          <div className={styles.cardHead}><h3>{group}</h3><span className={`${styles.badge} ${styles[status || "missing"]}`}><span aria-hidden="true" />{status ? stockLabel(status) : "No record"}</span></div>
          <div className={styles.units}><strong>{stock ? stock.units : "—"}</strong><span>units</span></div>
          <div className={styles.cardFoot}><p className={styles.minimum}>Minimum <strong>{stock ? stock.minimumUnits : "—"}</strong>{stock && <button type="button" className={styles.iconAction} aria-label={`Edit minimum threshold for ${group}`} title="Edit minimum threshold" disabled={!stock} onClick={event => openDialog("threshold", stock, event)}><FiEdit2 aria-hidden="true" /></button>}</p><button type="button" className={styles.restockButton} aria-label={`Restock ${group}`} title={`Add units to ${group} stock`} disabled={!stock} onClick={event => openDialog("restock", stock, event)}><FiPlus aria-hidden="true" /><span>Restock</span></button></div>
        </article>;
      })}</section>}

    <section className={styles.history} aria-labelledby="history-title">
      <div className={styles.historyHead}><div><p className={styles.kicker}>AUDIT TRAIL</p><h3 id="history-title">Stock movement history</h3><p>Recorded additions and deductions across blood groups.</p></div></div>
      <div className={styles.filters}>
        <label>Blood group<select name="bloodGroup" value={filters.bloodGroup} onChange={changeFilter}><option value="">All groups</option>{BLOOD_GROUPS.map(group => <option key={group} value={group}>{group}</option>)}</select></label>
        <label>Movement type<select name="type" value={filters.type} onChange={changeFilter}><option value="">All types</option>{types.map(type => <option key={type} value={type}>{label(type)}</option>)}</select></label>
        <label>Direction<select name="direction" value={filters.direction} onChange={changeFilter}><option value="">Both directions</option>{directions.map(direction => <option key={direction} value={direction}>{direction === "IN" ? "Incoming" : "Outgoing"}</option>)}</select></label>
      </div>
      {historyError ? <div className={styles.state} role="alert"><FiAlertTriangle aria-hidden="true" /><h3>Unable to load history</h3><p>{historyError}</p><button onClick={() => { setHistoryError(""); setHistoryRevision(current => current + 1); }}>Try again</button></div> :
        !history ? <div className={styles.historySkeleton} role="status" aria-label="Loading stock movements"><div /><div /><div /></div> :
        history.movements.length === 0 ? <div className={styles.state}><FiActivity aria-hidden="true" /><h3>No movements found</h3><p>Try different filters, or check back after stock changes.</p></div> :
        <div className={styles.tableScroll}><table><thead><tr><th>Group</th><th>Movement</th><th>Quantity</th><th>Previous</th><th>New balance</th><th>Administrator</th><th>When</th><th /></tr></thead><tbody>{history.movements.map(movement => <tr key={movement._id}>
          <td><strong>{movement.bloodGroup}</strong></td><td>{label(movement.type)}</td><td><span className={movement.direction === "IN" ? styles.incoming : styles.outgoing}>{movement.direction === "IN" ? "+" : "-"}{movement.units}</span></td><td>{previousBalance(movement)}</td><td>{movement.balanceAfter}</td><td>{movement.performedBy?.name || "—"}</td><td>{dateTime(movement.createdAt)}</td><td><button type="button" onClick={event => openDialog("movement", movement, event)}>Details</button></td>
        </tr>)}</tbody></table></div>}
      {history && <div className={styles.pagination}><span>{history.pagination.total} movement{history.pagination.total === 1 ? "" : "s"} · Page {page} of {Math.max(1, history.pagination.totalPages)}</span><div><button disabled={page <= 1} onClick={() => changePage(page - 1)}>Previous</button><button disabled={!history.pagination.hasNextPage} onClick={() => changePage(page + 1)}>Next</button></div></div>}
    </section>

    {dialog && <><button className={styles.backdrop} type="button" aria-label="Close dialog" onClick={closeDialog} /><div className={styles.dialog} role="dialog" aria-modal="true" aria-label={dialog.kind === "movement" ? "Movement details" : dialog.kind === "restock" ? `Restock ${dialog.item.bloodGroup}` : `Edit ${dialog.item.bloodGroup} threshold`} ref={dialogRef}>
      <div className={styles.dialogHead}><div><p className={styles.kicker}>{dialog.kind === "movement" ? "MOVEMENT DETAILS" : "INVENTORY ACTION"}</p><h3>{dialog.kind === "movement" ? `${dialog.item.bloodGroup} movement` : dialog.kind === "restock" ? `Restock ${dialog.item.bloodGroup}` : `Edit ${dialog.item.bloodGroup} threshold`}</h3></div><button type="button" aria-label="Close" title="Close dialog" disabled={saving} onClick={closeDialog}><FiX aria-hidden="true" /></button></div>
      {dialog.kind === "movement" ? <dl className={styles.details}>
        <div><dt>Type</dt><dd>{label(dialog.item.type)}</dd></div><div><dt>Direction</dt><dd>{dialog.item.direction === "IN" ? "Incoming" : "Outgoing"}</dd></div><div><dt>Quantity</dt><dd>{dialog.item.units} units</dd></div><div><dt>Previous balance</dt><dd>{previousBalance(dialog.item)}</dd></div><div><dt>New balance</dt><dd>{dialog.item.balanceAfter}</dd></div><div><dt>Administrator</dt><dd>{dialog.item.performedBy?.name || "—"}</dd></div><div><dt>Recorded</dt><dd>{dateTime(dialog.item.createdAt)}</dd></div>{dialog.item.note && <div><dt>Note</dt><dd>{dialog.item.note}</dd></div>}{dialog.item.relatedRequest && <div><dt>Related request</dt><dd>{dialog.item.relatedRequest}</dd></div>}
      </dl> : <form onSubmit={submit} noValidate>
        <p className={styles.dialogIntro}>{dialog.kind === "restock" ? "Add units to the existing stock record." : "Set the alert threshold for this blood group."}</p>
        <div className={styles.balance}><span>Current stock <strong>{dialog.item.units} units</strong></span><span>Current minimum <strong>{dialog.item.minimumUnits} units</strong></span>{dialog.kind === "restock" && <span>Expected balance <strong>{validNumber ? dialog.item.units + number : "—"} units</strong></span>}</div>
        <label className={styles.numberField}>{dialog.kind === "restock" ? "Units to add" : "Minimum units"}<input type="number" inputMode="numeric" min={dialog.kind === "restock" ? "1" : "0"} step="1" value={value} onChange={event => { setValue(event.target.value); setFormError(""); }} aria-invalid={!!formError} /></label>
        {formError && <p className={styles.formError} role="alert">{formError}</p>}
        <div className={styles.dialogActions}><button type="button" onClick={closeDialog} disabled={saving}>Cancel</button><button type="submit" className={styles.confirm} disabled={saving || (dialog.kind === "threshold" && unchanged)}>{saving ? "Saving..." : dialog.kind === "restock" ? "Confirm restock" : "Save threshold"}</button></div>
      </form>}
    </div></>}
  </div>;
}
