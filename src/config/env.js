import "dotenv/config";

/* ------------------------------------------------------------------
   Centralised environment reads.

   Nothing else in the codebase touches process.env directly — every
   module imports the values it needs from here, so defaults live in
   exactly one place and a missing key is visible at a glance.
------------------------------------------------------------------ */

const stripTrailingSlashes = (value) => String(value || "").replace(/\/+$/, "");

export const NODE_ENV = process.env.NODE_ENV || "development";
export const PORT = process.env.PORT || 8000;

/* Database. MONGO_DB selects the logical database for BOTH the mongoose
   connection and the BetterAuth `user` collection. */
export const MONGO_URI = process.env.MONGO_URI || "";
export const MONGO_DB = process.env.MONGO_DB || "krishihaat_db";

/* CORS allow-list: comma separated origins (FRONTEND_URLS wins). */
const rawOrigins =
  process.env.FRONTEND_URLS ||
  process.env.FRONTEND_URL ||
  "http://localhost:3000";

export const FRONTEND_URLS = rawOrigins
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

/** Single "primary" frontend origin — used for payment callback redirects. */
export const FRONTEND_URL =
  process.env.FRONTEND_URL || FRONTEND_URLS[0] || "http://localhost:3000";

export const ALLOW_VERCEL_PREVIEWS = process.env.ALLOW_VERCEL_PREVIEWS === "true";

/* Public base URL of THIS server, including the /api prefix and no
   trailing slash — SSLCommerz success/fail/cancel URLs are built from it. */
export const SERVER_URL = stripTrailingSlashes(
  process.env.SERVER_URL || `http://localhost:${PORT}/api`,
);

/* Must match `jwt({ jwt: { issuer, audience } })` in the frontend. */
export const JWT_ISSUER = process.env.JWT_ISSUER || "krishihaat";
export const JWT_AUDIENCE = process.env.JWT_AUDIENCE || "krishihaat-api";

/* BetterAuth: shared secret (HS* fallback) + base URL (JWKS fallback). */
export const BETTER_AUTH_SECRET =
  process.env.BETTER_AUTH_SECRET || process.env.JWT_SECRET || "";
export const BETTER_AUTH_URL = stripTrailingSlashes(
  process.env.BETTER_AUTH_URL || process.env.FRONTEND_URL || "",
);

/* SSLCommerz gateway. */
export const SSLC_STORE_ID = process.env.SSLC_STORE_ID || "";
export const SSLC_STORE_PASSWORD = process.env.SSLC_STORE_PASSWORD || "";
export const SSLC_BASE_URL = stripTrailingSlashes(
  process.env.SSLC_BASE_URL || "https://sandbox.sslcommerz.com",
);

/* Google Gemini (REST, no SDK). */
export const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
export const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.0-flash";

export default {
  NODE_ENV,
  PORT,
  MONGO_URI,
  MONGO_DB,
  FRONTEND_URLS,
  FRONTEND_URL,
  ALLOW_VERCEL_PREVIEWS,
  SERVER_URL,
  JWT_ISSUER,
  JWT_AUDIENCE,
  BETTER_AUTH_SECRET,
  BETTER_AUTH_URL,
  SSLC_STORE_ID,
  SSLC_STORE_PASSWORD,
  SSLC_BASE_URL,
  GEMINI_API_KEY,
  GEMINI_MODEL,
};
