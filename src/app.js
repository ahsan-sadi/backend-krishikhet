import express from "express";
import cors from "cors";
import { FRONTEND_URLS, ALLOW_VERCEL_PREVIEWS } from "./config/env.js";
import { notFound, errorHandler } from "./middlewares/error.js";

import cropRouter from "./modules/crop/crop.route.js";
import batchRouter, { operatorRouter } from "./modules/batch/batch.route.js";
import orderRouter from "./modules/order/order.route.js";
import paymentRouter from "./modules/payment/payment.route.js";
import aiRouter from "./modules/ai/ai.route.js";
import userRouter from "./modules/user/user.route.js";
import adminRouter from "./modules/admin/admin.route.js";

const app = express();

/* --- CORS -----------------------------------------------------------
   The Next.js app lives on another origin (and every Vercel preview
   deployment gets its own), so accept a comma-separated allow-list:
     FRONTEND_URLS=http://localhost:3000,https://krishihaat.vercel.app
   `*` cannot be used together with credentials, hence the explicit list
   plus an optional `*.vercel.app` escape hatch for preview builds. */
const corsOptions = {
  origin(origin, callback) {
    /* server-to-server / curl (no Origin header) and explicit allow-list */
    if (!origin) return callback(null, true);
    const clean = origin.replace(/\/+$/, "");
    const allowed =
      FRONTEND_URLS.includes(clean) ||
      (ALLOW_VERCEL_PREVIEWS &&
        /^https:\/\/[\w-]+\.vercel\.app$/.test(clean));
    callback(null, allowed);
  },
  credentials: true,
  methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "Accept"],
  maxAge: 600,
};

app.use(cors(corsOptions));
app.use(express.json({ limit: "2mb" }));
/* SSLCommerz may POST its success/fail/cancel callbacks as forms. */
app.use(express.urlencoded({ extended: true, limit: "2mb" }));

/* ---------------------------- public ------------------------------- */

app.get("/health", (req, res) => {
  res.json({
    ok: true,
    service: "krishihaat-api",
    time: new Date().toISOString(),
  });
});

app.get("/", (req, res) => {
  res.json({ service: "krishihaat-api", message: "KrishiHaat harvest pre-order API" });
});

/* ----------------------------- /api -------------------------------- */

const api = express.Router();

api.use("/crops", cropRouter);
api.use("/batches", batchRouter);
api.use("/operator", operatorRouter);
api.use("/orders", orderRouter);
api.use("/payments", paymentRouter);
api.use("/ai", aiRouter);
api.use("/admin", adminRouter);
api.use(userRouter); // exposes GET/PATCH /api/profile

app.use("/api", api);

/* --------------------------- errors -------------------------------- */

app.use(notFound);
app.use(errorHandler);

export default app;
