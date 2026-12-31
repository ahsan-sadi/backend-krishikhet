/**
 * Wraps an async route handler so a rejected promise is forwarded to
 * Express' error middleware instead of becoming an unhandled rejection.
 */
export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

export default asyncHandler;
