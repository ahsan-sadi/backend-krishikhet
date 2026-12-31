import { Router } from "express";
import { verifyToken, verifyUser } from "../../middlewares/auth.js";
import * as paymentController from "./payment.controller.js";

const router = Router();

/* Buyer history (literal) before callback literals — no overlap today,
   order kept so a future `/:id` route cannot swallow them. */
router.get("/my", verifyToken, verifyUser, paymentController.listMyPayments);

/* Public: SSLCommerz redirects the browser here (GET) or posts (POST). */
router.get("/success", paymentController.success);
router.post("/success", paymentController.success);
router.get("/fail", paymentController.fail);
router.post("/fail", paymentController.fail);
router.get("/cancel", paymentController.cancel);
router.post("/cancel", paymentController.cancel);

export default router;
