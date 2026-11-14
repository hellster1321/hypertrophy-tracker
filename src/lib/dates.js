/**
 * Today's date on this phone, as YYYY-MM-DD. Sessions used to be dated with
 * toISOString(), which is UTC — in Brisbane a 6 am session was recorded as the
 * previous day.
 */
export function localDate(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
