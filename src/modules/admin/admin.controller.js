import { asyncHandler } from "../../utils/asyncHandler.js";
import * as adminService from "./admin.service.js";

/** GET /api/admin/users?role= */
export const listUsers = asyncHandler(async (req, res) => {
  const users = await adminService.listUsers(req.query.role);
  res.json({ users });
});

/** PATCH /api/admin/users/:id/verify {isVerified} */
export const verifyUser = asyncHandler(async (req, res) => {
  const { isVerified } = req.body || {};
  if (typeof isVerified !== "boolean") {
    return res.status(400).json({ error: "isVerified must be a boolean" });
  }
  const user = await adminService.verifyOperatorAccount(
    req.params.id,
    isVerified,
  );
  res.json({ user });
});

/** GET /api/admin/batches?status= */
export const listBatches = asyncHandler(async (req, res) => {
  const batches = await adminService.listBatches(req.query.status);
  res.json({ batches });
});

/** GET /api/admin/payments?status= */
export const listPayments = asyncHandler(async (req, res) => {
  const payments = await adminService.listPayments(req.query.status);
  res.json({ payments });
});

/** GET /api/admin/stats */
export const getStats = asyncHandler(async (req, res) => {
  const stats = await adminService.getStats();
  res.json(stats);
});
