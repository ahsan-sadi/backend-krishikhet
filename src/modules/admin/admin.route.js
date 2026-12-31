import { Router } from "express";
import { verifyToken, verifyAdmin } from "../../middlewares/auth.js";
import * as adminController from "./admin.controller.js";

const router = Router();

/* Everything under /api/admin requires an admin token. */
router.use(verifyToken, verifyAdmin);

router.get("/users", adminController.listUsers);
router.patch("/users/:id/verify", adminController.verifyUser);
router.get("/batches", adminController.listBatches);
router.get("/payments", adminController.listPayments);
router.get("/stats", adminController.getStats);

export default router;
