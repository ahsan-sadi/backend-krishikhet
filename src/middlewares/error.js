/* 404 — every request that reaches this has no matching route. */
export function notFound(req, res) {
  res.status(404).json({ error: "Not found" });
}

/* Central error handler. Services/controllers signal HTTP failures by
   throwing an Error with a `status` property (e.g. err.status = 409). */
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  const status = Number(err?.status || err?.statusCode) || 500;

  if (err?.expose) {
    /* deliberate API error (already warned about where it was raised) */
    console.warn(`[${status}]`, err?.message);
  } else if (status >= 500) {
    console.error("[error]", err);
  } else {
    console.warn(`[${status}]`, err?.message);
  }

  const message =
    status < 500 || err?.expose === true
      ? err?.message || "Bad request"
      : "Internal server error";

  res.status(status).json({ error: message });
}
