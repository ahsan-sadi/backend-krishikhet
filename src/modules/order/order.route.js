import { Router } from "express";
import { verifyToken, verifyUser } from "../../middlewares/auth.js";
import * as orderController from "./order.controller.js";

const router = Router();

/* Literal `/my` before `/:id`-style routes (none here yet, kept for safety). */
router.get("/my", verifyToken, verifyUser, orderController.listMyOrders);
router.post("/", verifyToken, verifyUser, orderController.createOrder);

export default router;
