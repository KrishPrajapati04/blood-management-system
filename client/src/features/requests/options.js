export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
export const STATUSES = ["PENDING", "APPROVED", "REJECTED", "FULFILLED", "CANCELLED"];
export const URGENCIES = ["NORMAL", "URGENT"];

export function requestDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" :
    new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" }).format(date);
}
