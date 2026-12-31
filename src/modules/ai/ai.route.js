import { Router } from "express";
import { verifyToken, verifyUser, verifyOperator } from "../../middlewares/auth.js";
import * as aiController from "./ai.controller.js";

const router = Router();

router.post("/assistant", verifyToken, verifyUser, aiController.assistant);
router.post("/crop-tips", verifyToken, verifyUser, aiController.cropTips);
router.post(
  "/batch-description",
  verifyToken,
  verifyOperator,
  aiController.batchDescription,
);
router.post(
  "/price-suggestion",
  verifyToken,
  verifyOperator,
  aiController.priceSuggestion,
);

export default router;
