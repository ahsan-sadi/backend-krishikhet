import { Router } from "express";
import { verifyToken, verifyOperator } from "../../middlewares/auth.js";
import * as batchController from "./batch.controller.js";

const router = Router();

/* Literals first: `/mine` must win over `/:id`. */
router.get("/", batchController.listBatches);
router.get("/mine", verifyToken, verifyOperator, batchController.listMyBatches);
router.post("/", verifyToken, verifyOperator, batchController.createBatch);

router.get("/:id", batchController.getBatch);
router.get(
  "/:id/orders",
  verifyToken,
  verifyOperator,
  batchController.getBatchOrders,
);
router.patch("/:id", verifyToken, verifyOperator, batchController.updateBatch);
router.patch(
  "/:id/status",
  verifyToken,
  verifyOperator,
  batchController.changeBatchStatus,
);
router.delete("/:id", verifyToken, verifyOperator, batchController.deleteBatch);

/* GET /api/operator/stats — mounted at `/operator` by app.js. Kept in the
   batch module because it aggregates over batches (and payments). */
export const operatorRouter = Router();
operatorRouter.get(
  "/stats",
  verifyToken,
  verifyOperator,
  batchController.getOperatorStats,
);

export default router;
