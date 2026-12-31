import { asyncHandler } from "../../utils/asyncHandler.js";
import * as orderService from "./order.service.js";

/** POST /api/orders — buyer pre-orders kg and gets a payment URL. */
export const createOrder = asyncHandler(async (req, res) => {
  const result = await orderService.createOrder(req.body || {}, req.user);
  res.status(201).json(result);
});

/** GET /api/orders/my?status= — the signed-in buyer's orders. */
export const listMyOrders = asyncHandler(async (req, res) => {
  const orders = await orderService.listMyOrders(req.user, req.query.status);
  res.json({ orders });
});
