import mongoose from "mongoose";
import { Batch } from "./batch.model.js";
import { Crop } from "../crop/crop.model.js";
import { Order } from "../order/order.model.js";
import { Payment } from "../payment/payment.model.js";

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const SORT_OPTIONS = {
  "price-asc": { pricePerKg: 1 },
  "price-desc": { pricePerKg: -1 },
  "harvest-asc": { harvestDate: 1 },
  newest: { createdAt: -1 },
};

/**
 * Builds the Mongo filter for GET /api/batches entirely on the server.
 * `status` defaults to `open`; user search input is regex-escaped so a
 * stray "(" or "\\" can't throw inside RegExp and 500 the page.
 */
export function buildBatchQuery(params = {}) {
  const query = {};

  if (params.status) query.status = String(params.status);
  else query.status = "open";

  const search = String(params.search || "").trim();
  if (search) {
    const rx = new RegExp(escapeRegex(search), "i");
    query.$or = [{ title: rx }, { cropName: rx }];
  }

  if (params.category) query.category = String(params.category);
  if (params.district) query.district = String(params.district);
  /* `soldOut=false` hides batches with nothing left to pre-order. */
  if (String(params.soldOut) === "false") query.availableKg = { $gt: 0 };

  return query;
}

export async function listBatches(params = {}) {
  const query = buildBatchQuery(params);

  const page = Math.max(1, parseInt(params.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(params.limit, 10) || 9));
  const sort = SORT_OPTIONS[params.sort] || SORT_OPTIONS.newest;

  const [batches, total] = await Promise.all([
    Batch.find(query).sort(sort).skip((page - 1) * limit).limit(limit).lean(),
    Batch.countDocuments(query),
  ]);

  return {
    batches,
    total,
    page,
    totalPages: Math.ceil(total / limit),
  };
}

async function loadBatchOr404(id) {
  if (!mongoose.isValidObjectId(id)) throw httpError(400, "Invalid batch id");
  const batch = await Batch.findById(id).lean();
  if (!batch) throw httpError(404, "Batch not found");
  return batch;
}

export async function getBatchById(id) {
  /* Any status is visible: dispatched/delivered batches still have a page. */
  return loadBatchOr404(id);
}

export async function listMyBatches(user, status) {
  const query = { operatorEmail: user.email };
  if (status) query.status = String(status);
  return Batch.find(query).sort({ createdAt: -1 }).lean();
}

export async function createBatch(body, user) {
  if (user.isVerified !== true) {
    throw httpError(403, "Operator not verified by admin");
  }

  const { cropId, title, district, harvestDate } = body;
  if (!cropId || !mongoose.isValidObjectId(cropId)) {
    throw httpError(400, "A valid cropId is required");
  }
  if (!title || !String(title).trim()) throw httpError(400, "title is required");
  if (!district || !String(district).trim()) {
    throw httpError(400, "district is required");
  }

  const totalKg = Number(body.totalKg);
  const pricePerKg = Number(body.pricePerKg);
  const minOrderKg = Number(body.minOrderKg);
  const deliveryCharge = body.deliveryCharge === undefined ? 0 : Number(body.deliveryCharge);

  if (!Number.isFinite(totalKg) || totalKg <= 0) {
    throw httpError(400, "totalKg must be a positive number");
  }
  if (!Number.isFinite(pricePerKg) || pricePerKg <= 0) {
    throw httpError(400, "pricePerKg must be a positive number");
  }
  if (!Number.isFinite(minOrderKg) || minOrderKg <= 0) {
    throw httpError(400, "minOrderKg must be a positive number");
  }
  if (!Number.isFinite(deliveryCharge) || deliveryCharge < 0) {
    throw httpError(400, "deliveryCharge must be 0 or more");
  }
  if (minOrderKg > totalKg) {
    throw httpError(400, "minOrderKg cannot exceed totalKg");
  }

  const parsedHarvest = new Date(harvestDate);
  if (Number.isNaN(parsedHarvest.getTime())) {
    throw httpError(400, "harvestDate must be a valid date");
  }
  if (parsedHarvest.getTime() <= Date.now()) {
    throw httpError(400, "Harvest date must be in the future");
  }

  const crop = await Crop.findById(cropId).lean();
  if (!crop || crop.isActive === false) {
    throw httpError(400, "Crop not found or inactive");
  }

  return Batch.create({
    cropId,
    cropName: crop.name,
    category: crop.category,
    title: String(title).trim(),
    description: body.description || "",
    image: body.image || crop.image || "",
    district: String(district).trim(),
    harvestDate: parsedHarvest,
    totalKg,
    availableKg: totalKg,
    pricePerKg,
    minOrderKg,
    deliveryCharge,
    status: "open",
    operatorName: user.name || "",
    operatorEmail: user.email,
    farmName: user.farmName || "",
  });
}

export async function updateBatch(id, body, user) {
  const batch = await loadBatchOr404(id);

  if (batch.operatorEmail !== user.email) {
    throw httpError(403, "Not authorized to update this batch");
  }
  if (user.isVerified !== true) {
    throw httpError(403, "Operator not verified by admin");
  }
  if (batch.status !== "open") {
    throw httpError(400, "Batch can only be edited while it is open");
  }

  const updates = {};
  const editable = [
    "title",
    "description",
    "image",
    "district",
    "harvestDate",
    "totalKg",
    "pricePerKg",
    "minOrderKg",
    "deliveryCharge",
  ];
  for (const key of editable) {
    if (body[key] !== undefined) updates[key] = body[key];
  }
  /* status, availableKg, operatorEmail/Name, farmName, createdAt are immutable. */

  if (body.harvestDate !== undefined) {
    const parsed = new Date(body.harvestDate);
    if (Number.isNaN(parsed.getTime())) {
      throw httpError(400, "harvestDate must be a valid date");
    }
    if (parsed.getTime() <= Date.now()) {
      throw httpError(400, "Harvest date must be in the future");
    }
    updates.harvestDate = parsed;
  }

  if (body.totalKg !== undefined) {
    const totalKg = Number(body.totalKg);
    const sold = batch.totalKg - batch.availableKg;
    if (!Number.isFinite(totalKg) || totalKg <= 0) {
      throw httpError(400, "totalKg must be a positive number");
    }
    if (totalKg < sold) {
      throw httpError(
        400,
        `totalKg cannot be less than the ${sold} kg already sold`,
      );
    }
    updates.totalKg = totalKg;
    updates.availableKg = totalKg - sold; // keep the sold amount intact
  }

  for (const key of ["pricePerKg", "minOrderKg", "deliveryCharge"]) {
    if (body[key] !== undefined) {
      const value = Number(body[key]);
      if (!Number.isFinite(value) || value < 0 || (key !== "deliveryCharge" && value <= 0)) {
        throw httpError(400, `${key} must be a positive number`);
      }
      updates[key] = value;
    }
  }

  /* A crop re-check happens only when the batch is moved to another crop. */
  if (body.cropId !== undefined && String(body.cropId) !== String(batch.cropId)) {
    if (!mongoose.isValidObjectId(body.cropId)) {
      throw httpError(400, "A valid cropId is required");
    }
    const crop = await Crop.findById(body.cropId).lean();
    if (!crop || crop.isActive === false) {
      throw httpError(400, "Crop not found or inactive");
    }
    updates.cropId = body.cropId;
    updates.cropName = crop.name;
    updates.category = crop.category;
  }

  if (!Object.keys(updates).length) throw httpError(400, "Nothing to update");

  return Batch.findByIdAndUpdate(id, updates, { returnDocument: "after" }).lean();
}

export async function deleteBatch(id, user) {
  const batch = await loadBatchOr404(id);

  if (batch.operatorEmail !== user.email) {
    throw httpError(403, "Not authorized to delete this batch");
  }

  const hasConfirmed = await Order.exists({
    batchId: id,
    status: "confirmed",
  });
  if (hasConfirmed) {
    throw httpError(409, "Cannot delete: batch has confirmed orders");
  }

  await Batch.findByIdAndDelete(id);
  return { deleted: true };
}

/** Legal transitions only; delivered/cancelled are final states. */
const STATUS_TRANSITIONS = {
  "open>dispatched": async (batchId) => {
    await Order.updateMany(
      { batchId, status: "confirmed" },
      { status: "dispatched" },
    );
    return "dispatched";
  },
  "open>cancelled": async (batchId) => {
    await Order.updateMany(
      { batchId, status: "confirmed" },
      { status: "cancelled", paymentStatus: "refund_pending" },
    );
    return "cancelled";
  },
  "dispatched>delivered": async (batchId) => {
    await Order.updateMany(
      { batchId, status: "dispatched" },
      { status: "delivered" },
    );
    return "delivered";
  },
};

export async function changeBatchStatus(id, nextStatus, user) {
  const batch = await loadBatchOr404(id);

  if (batch.operatorEmail !== user.email) {
    throw httpError(403, "Not authorized to update this batch");
  }

  const transition = STATUS_TRANSITIONS[`${batch.status}>${nextStatus}`];
  if (!transition) {
    throw httpError(
      400,
      `Cannot change batch status from "${batch.status}" to "${nextStatus}"`,
    );
  }

  const status = await transition(batch._id);
  return Batch.findByIdAndUpdate(id, { status }, { returnDocument: "after" }).lean();
}

export async function getBatchOrders(id, user) {
  const batch = await loadBatchOr404(id);

  if (batch.operatorEmail !== user.email) {
    throw httpError(403, "Not authorized to view orders for this batch");
  }

  const orders = await Order.find({ batchId: id })
    .sort({ createdAt: -1 })
    .lean();

  const counted = ["confirmed", "dispatched", "delivered"];
  const totalKgSold = orders
    .filter((order) => counted.includes(order.status))
    .reduce((sum, order) => sum + order.quantityKg, 0);
  const revenue = orders
    .filter((order) => order.paymentStatus === "paid")
    .reduce((sum, order) => sum + order.totalAmount, 0);

  return {
    orders,
    summary: {
      totalOrders: orders.length,
      totalKgSold,
      kgLeft: batch.availableKg,
      revenue,
    },
  };
}

/** Module 60 style aggregation: $match → $group → $sum. */
export async function getOperatorStats(user) {
  const batches = await Batch.find({ operatorEmail: user.email })
    .select("status totalKg availableKg")
    .lean();

  const totalBatches = batches.length;
  const openBatches = batches.filter((batch) => batch.status === "open").length;
  const totalKgSold = batches.reduce(
    (sum, batch) => sum + (batch.totalKg - batch.availableKg),
    0,
  );

  const batchIds = batches.map((batch) => batch._id);
  const [revenueRow] = await Payment.aggregate([
    { $match: { batchId: { $in: batchIds }, status: "VALID" } },
    { $group: { _id: null, revenue: { $sum: "$amount" }, count: { $sum: 1 } } },
  ]);

  return {
    totalBatches,
    openBatches,
    totalKgSold,
    revenue: revenueRow?.revenue || 0,
  };
}
