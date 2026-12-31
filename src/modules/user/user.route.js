import { Router } from "express";
import { verifyToken } from "../../middlewares/auth.js";
import * as userController from "./user.controller.js";

/* Mounted at the /api root by app.js — the contract exposes `/profile`
   directly (no `/user` prefix). Any signed-in role may edit their own
   profile; identity fields are filtered in the controller. */
const router = Router();

router.get("/profile", verifyToken, userController.getProfile);
router.patch("/profile", verifyToken, userController.updateProfile);

export default router;
