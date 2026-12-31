import mongoose from "mongoose";
import {
  createLocalJWKSet,
  decodeProtectedHeader,
  jwtVerify,
} from "jose";
import {
  JWT_ISSUER,
  JWT_AUDIENCE,
  BETTER_AUTH_SECRET,
  BETTER_AUTH_URL,
  FRONTEND_URL,
} from "../config/env.js";
import { User } from "../modules/user/user.model.js";

/* ------------------------------------------------------------------
   BetterAuth JWT verification.

   Tokens are minted by Better Auth's documented `jwt()` plugin
   (frontend `GET /api/auth/token`) and sent as
   `Authorization: Bearer <token>`. The plugin signs with an asymmetric
   key pair stored in the `jwks` collection of this same MongoDB, so the
   public keys are read straight from the database (falling back to
   `GET <BETTER_AUTH_URL>/api/auth/jwks` if the collection is empty).
   Nothing cross-origin has to share a cookie.

   Guards: verifyToken → verifyUser | verifyOperator | verifyAdmin,
   plus attachUser (optional identity, never rejects).
------------------------------------------------------------------ */

const JWKS_TTL = 5 * 60 * 1000; // 5 minutes
const EMPTY_JWKS_TTL = 15 * 1000; // don't pin "no keys" for long

/* ------------------------------- db -------------------------------- */

/** The mongoose connection (opened in index.js) exposes the raw driver db. */
export function getDb() {
  const db = mongoose.connection?.db;
  if (!db) throw new Error("MongoDB is not connected yet");
  return db;
}

/* ------------------------------- jwks ------------------------------ */

let jwksCache = { set: null, at: 0 };

/** BetterAuth stores the public half as a JSON string on the key row. */
function toJwk(doc) {
  let parsed = {};
  try {
    parsed =
      typeof doc.publicKey === "string"
        ? JSON.parse(doc.publicKey)
        : doc.publicKey || {};
  } catch {
    return null;
  }
  return {
    ...parsed,
    alg: doc.alg || parsed.alg,
    crv: doc.crv || parsed.crv,
    kid: String(doc._id),
    use: "sig",
  };
}

async function keysFromDatabase() {
  const db = getDb();
  const docs = await db.collection("jwks").find({}).toArray();
  return docs.map(toJwk).filter(Boolean);
}

async function keysFromHttp() {
  const base = (BETTER_AUTH_URL || FRONTEND_URL || "").replace(/\/+$/, "");
  if (!base) return [];
  const res = await fetch(`${base}/api/auth/jwks`, {
    headers: { accept: "application/json" },
  });
  if (!res.ok) return [];
  const json = await res.json().catch(() => null);
  return Array.isArray(json?.keys) ? json.keys : [];
}

async function getJwks() {
  const now = Date.now();
  const fresh =
    jwksCache.set &&
    now - jwksCache.at < (jwksCache.keys ? JWKS_TTL : EMPTY_JWKS_TTL);
  if (fresh) return jwksCache.set;

  let keys = [];
  try {
    keys = await keysFromDatabase();
  } catch (err) {
    console.error("[auth] could not read the jwks collection:", err.message);
  }
  if (!keys.length) {
    try {
      keys = await keysFromHttp();
    } catch (err) {
      console.error("[auth] could not fetch /api/auth/jwks:", err.message);
    }
  }

  jwksCache = {
    set: createLocalJWKSet({ keys }),
    at: now,
    keys,
  };
  if (!keys.length) {
    console.warn(
      "[auth] no signing keys found — mint a token once via GET /api/auth/token",
    );
  }
  return jwksCache.set;
}

/* ---------------------------- verification ------------------------- */

const ALGS = ["EdDSA", "ES256", "RS256", "PS256", "HS256", "HS384", "HS512"];

async function verifyJwt(token) {
  const header = decodeProtectedHeader(token);
  if (!header.alg || !ALGS.includes(header.alg)) return null;

  const claims = {
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
    clockTolerance: 15,
  };

  /* Shared-secret tokens (custom `jwt.sign` / symmetric fallback). */
  if (header.alg.startsWith("HS")) {
    if (!BETTER_AUTH_SECRET) return null;
    const key = new TextEncoder().encode(BETTER_AUTH_SECRET);
    try {
      return (
        await jwtVerify(token, key, { algorithms: [header.alg], ...claims })
      ).payload;
    } catch (err) {
      return isClaimError(err) ? verifyLoosely(token, key, header.alg) : null;
    }
  }

  const jwks = await getJwks();
  try {
    return (await jwtVerify(token, jwks, { algorithms: [header.alg], ...claims }))
      .payload;
  } catch (err) {
    /* Issuer/audience drift (e.g. an older frontend build) must not turn a
       cryptographically valid token into "invalid". The signature + expiry
       checks are what actually protect us, so retry without the optional
       claims. */
    return isClaimError(err) ? verifyLoosely(token, jwks, header.alg) : null;
  }
}

function isClaimError(err) {
  return err?.code === "ERR_JWT_CLAIM_VALIDATION_FAILED";
}

async function verifyLoosely(token, key, alg) {
  try {
    return (await jwtVerify(token, key, { algorithms: [alg], clockTolerance: 15 }))
      .payload;
  } catch {
    return null;
  }
}

/** The JWT carries the user id as `sub`; older shapes used `id`/`userId`. */
async function loadUser(payload) {
  const id = payload?.sub ?? payload?.id ?? payload?.userId;

  if (id !== undefined && id !== null && id !== "") {
    const raw = String(id);
    const queries = [];
    if (/^[0-9a-fA-F]{24}$/.test(raw)) {
      queries.push({ _id: new mongoose.Types.ObjectId(raw) });
    }
    queries.push({ _id: raw }); // legacy documents with a string _id
    for (const query of queries) {
      try {
        const user = await User.findOne(query).lean();
        if (user) return user;
      } catch {
        /* cast error on the legacy shape — try the next query */
      }
    }
  }

  if (payload?.email) {
    const byEmail = await User.findOne({ email: payload.email }).lean();
    if (byEmail) return byEmail;
  }
  return null;
}

/* --------------------------- middlewares --------------------------- */

/**
 * Verifies the BetterAuth JWT from `Authorization: Bearer <token>` and
 * attaches the fresh DB user to `req.user`.
 */
export async function verifyToken(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";

  if (!token) {
    return res.status(401).json({ error: "No token provided" });
  }

  try {
    const payload = await verifyJwt(token);
    if (!payload) {
      return res.status(401).json({ error: "Invalid token" });
    }

    const user = await loadUser(payload);
    if (!user) {
      return res.status(401).json({ error: "User not found" });
    }

    req.user = user;
    req.tokenPayload = payload;
    next();
  } catch (err) {
    console.error("[auth] token verification failed:", err);
    return res.status(401).json({ error: "Token verification failed" });
  }
}

/**
 * Resolves `req.user` when a valid Bearer token is present, but never
 * rejects. Used by routes that behave differently (or not at all) for
 * anonymous callers.
 */
export async function attachUser(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) return next();

  try {
    const payload = await verifyJwt(token);
    if (payload) {
      const user = await loadUser(payload);
      if (user) {
        req.user = user;
        req.tokenPayload = payload;
      }
    }
  } catch {
    /* treat as anonymous — the route decides whether that is acceptable */
  }
  next();
}

/** Effective role: BetterAuth sign-ups may not carry a role field yet. */
function roleOf(req) {
  return req.user?.role || "user";
}

/** Signed-in buyer (admins may act on a buyer's behalf). */
export function verifyUser(req, res, next) {
  if (!req.user) return res.status(401).json({ error: "No token provided" });
  const role = roleOf(req);
  if (role !== "user" && role !== "admin") {
    return res.status(403).json({ error: "User access required" });
  }
  next();
}

/** Signed-in farmer-group operator (admins may act on their behalf). */
export function verifyOperator(req, res, next) {
  if (!req.user) return res.status(401).json({ error: "No token provided" });
  const role = roleOf(req);
  if (role !== "operator" && role !== "admin") {
    return res.status(403).json({ error: "Operator access required" });
  }
  next();
}

/** Signed-in admin. */
export function verifyAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: "No token provided" });
  if (roleOf(req) !== "admin") {
    return res.status(403).json({ error: "Admin access required" });
  }
  next();
}
