import "dotenv/config";
import mongoose from "mongoose";
import app from "./src/app.js";
import { MONGO_URI, MONGO_DB, PORT, NODE_ENV } from "./src/config/env.js";

/* ------------------------------------------------------------------
   KrishiHaat API entry point.

   Loads .env, opens the mongoose connection (a missing/typo'd MONGO_URI
   used to crash with an opaque stack trace — surface the actual cause),
   starts the dev server and exports the Express app for Vercel.
------------------------------------------------------------------ */

try {
  await mongoose.connect(MONGO_URI, { dbName: MONGO_DB });
  console.log(`[startup] Connected to MongoDB (database: ${MONGO_DB}).`);
} catch (err) {
  console.error(
    "[startup] Could not connect to MongoDB.",
    "Check MONGO_URI / MONGO_DB in .env.",
    err?.message || err,
  );
}

if (NODE_ENV !== "production") {
  app.listen(PORT, () => {
    console.log(`KrishiHaat API running on http://localhost:${PORT}`);
  });
}

export default app;
