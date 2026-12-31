import mongoose from "mongoose";
import { Batch } from "../batch/batch.model.js";
import { Order } from "./order.model.js";
import { initPayment } from "../payment/payment.service.js";
import { generateTranId } from "../../utils/tranId.js";

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

/**
 * Creates a pre-order for an open batch and starts SSLCommerz checkout.
 * Totals are ALWAYS computed server-side from the batch — the client only
 * sends quantity and delivery details.
 */
export async function createOrder(body, user) {
  const { batchId, phone, deliveryDistrict, deliveryAddress } = body || {};

  if (!batchId || !mongoose.isValidObjectId(batchId)) {
    throw httpError(400, "A valid batchId is required");
  }
  if (!phone || !deliveryDistrict || !deliveryAddress) {
    throw httpError(
      400,
      "phone, deliveryDistrict and deliveryAddress are required",
    );
  }

  const quantityKg = Number(body.quantityKg);
  if (!Number.isInteger(quantityKg) || quantityKg <= 0) {
    throw httpError(400, "quantityKg must be a whole number of kilograms");
  }

  const batch = await Batch.findById(batchId).lean();
  if (!batch) throw httpError(404, "Batch not found");
  if (batch.status !== "open") {
    throw httpError(400, "This batch is not open for pre-orders");
  }
  if (!batch.harvestDate || batch.harvestDate.getTime() <= Date.now()) {
    throw httpError(400, "Harvest date has passed");
  }
  if (quantityKg < batch.minOrderKg) {
    throw httpError(400, `Minimum order for this batch is ${batch.minOrderKg} kg`);
  }
  if (quantityKg > batch.availableKg) {
    throw httpError(400, `Only ${batch.availableKg} kg is still available`);
  }

  const totalAmount = quantityKg * batch.pricePerKg + batch.deliveryCharge;
  const tranId = generateTranId();

  const order = await Order.create({
    batchId: batch._id,
    batchTitle: batch.title,
    cropName: batch.cropName,
    image: batch.image,
    harvestDate: batch.harvestDate,
    operatorEmail: batch.operatorEmail,
    farmName: batch.farmName,
    /* Identity comes from the verified token, never from the body. */
    buyerName: user.name || "",
    buyerEmail: user.email,
    buyerPhone: phone,
    deliveryAddress,
    deliveryDistrict,
    quantityKg,
    pricePerKg: batch.pricePerKg,
    deliveryCharge: batch.deliveryCharge,
    totalAmount,
    status: "pending",
    paymentStatus: "unpaid",
    tranId,
  });

  try {
    const paymentUrl = await initPayment(order, batch);
    return { paymentUrl, tranId, orderId: order._id };
  } catch (err) {
    /* The buyer never reached the gateway — don't leave a dangling order. */
    await Order.deleteOne({ _id: order._id });
    if (err?.status && err.status < 500) throw err;
    const failure = new Error(
      "Could not start payment with SSLCommerz. Please try again.",
    );
    failure.status = 502;
    failure.expose = true; // contract: the buyer sees this message
    throw failure;
  }
}

/** The buyer's own orders — email always comes from the verified token. */
export async function listMyOrders(user, status) {
  const query = { buyerEmail: user.email };
  if (status) query.status = String(status);
  return Order.find(query).sort({ createdAt: -1 }).lean();
}
