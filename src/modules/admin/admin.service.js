import { User } from "../user/user.model.js";
import { Batch } from "../batch/batch.model.js";
import { Order } from "../order/order.model.js";
import { Payment } from "../payment/payment.model.js";

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/** All accounts (passwords never live on this collection; excluded anyway). */
export async function listUsers(role) {
  const query = {};
  if (role) query.role = String(role);
  return User.find(query)
    .select("-password")
    .sort({ createdAt: -1 })
    .lean();
}

/** Admin verifies (or un-verifies) an operator account. */
export async function verifyOperatorAccount(id, isVerified) {
  const user = await User.findById(id).lean();
  if (!user) throw httpError(404, "User not found");
  if (user.role !== "operator") {
    throw httpError(400, "Only operator accounts can be verified");
  }
  return User.findByIdAndUpdate(
    id,
    { $set: { isVerified: Boolean(isVerified) } },
    { returnDocument: "after" },
  )
    .select("-password")
    .lean();
}

export async function listBatches(status) {
  const query = {};
  if (status) query.status = String(status);
  return Batch.find(query).sort({ createdAt: -1 }).lean();
}

export async function listPayments(status) {
  const query = {};
  if (status) query.status = String(status);
  return Payment.find(query).sort({ createdAt: -1 }).lean();
}

/**
 * Admin dashboard: card counters + a Recharts-ready revenue-by-category
 * chart + orders per month for the last 6 months (Module 60 style
 * $match / $lookup / $group / $sum aggregations).
 */
export async function getStats() {
  const [totalUsers, totalOperators, pendingOperators, totalBatches] =
    await Promise.all([
      User.countDocuments({}),
      User.countDocuments({ role: "operator" }),
      User.countDocuments({ role: "operator", isVerified: { $ne: true } }),
      Batch.countDocuments({}),
    ]);

  const [revenueRow] = await Payment.aggregate([
    { $match: { status: "VALID" } },
    { $group: { _id: null, totalRevenue: { $sum: "$amount" } } },
  ]);

  /* Revenue by crop category: payments → orders → batches. */
  const chart = await Payment.aggregate([
    { $match: { status: "VALID" } },
    {
      $lookup: {
        from: "orders",
        localField: "orderId",
        foreignField: "_id",
        as: "order",
      },
    },
    { $unwind: "$order" },
    {
      $lookup: {
        from: "batches",
        localField: "batchId",
        foreignField: "_id",
        as: "batch",
      },
    },
    { $unwind: "$batch" },
    {
      $group: {
        _id: "$batch.category",
        revenue: { $sum: "$amount" },
        payments: { $sum: 1 },
      },
    },
    {
      $project: {
        _id: 0,
        category: "$_id",
        revenue: 1,
        payments: 1,
      },
    },
    { $sort: { revenue: -1 } },
  ]);

  /* Orders per month, last 6 calendar months (zero-filled). */
  const start = new Date();
  start.setDate(1);
  start.setHours(0, 0, 0, 0);
  start.setMonth(start.getMonth() - 5);

  const rows = await Order.aggregate([
    { $match: { createdAt: { $gte: start } } },
    {
      $group: {
        _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
        count: { $sum: 1 },
      },
    },
  ]);
  const counts = new Map(rows.map((row) => [row._id, row.count]));

  const ordersPerMonth = [];
  const cursor = new Date(start);
  for (let i = 0; i < 6; i += 1) {
    const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`;
    ordersPerMonth.push({
      month: MONTHS[cursor.getMonth()],
      orders: counts.get(key) || 0,
    });
    cursor.setMonth(cursor.getMonth() + 1);
  }

  return {
    cards: {
      totalUsers,
      totalOperators,
      pendingOperators,
      totalBatches,
      totalRevenue: revenueRow?.totalRevenue || 0,
    },
    chart,
    ordersPerMonth,
  };
}
