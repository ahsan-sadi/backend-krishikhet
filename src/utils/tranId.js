/* Unambiguous alphabet — no 0/O or 1/I (they read badly in SMS/receipts). */
const CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const pad = (n) => String(n).padStart(2, "0");

/**
 * Unique SSLCommerz transaction id: `KH<yyMMddHHmmss><4 random chars>`
 * e.g. `KH261231143022X7K9`. The timestamp keeps ids sortable, the random
 * suffix keeps two orders created in the same second apart.
 */
export function generateTranId(prefix = "KH") {
  const now = new Date();
  const stamp =
    String(now.getFullYear()).slice(2) +
    pad(now.getMonth() + 1) +
    pad(now.getDate()) +
    pad(now.getHours()) +
    pad(now.getMinutes()) +
    pad(now.getSeconds());

  let suffix = "";
  for (let i = 0; i < 4; i += 1) {
    suffix += CHARS[Math.floor(Math.random() * CHARS.length)];
  }
  return `${prefix}${stamp}${suffix}`;
}

export default generateTranId;
