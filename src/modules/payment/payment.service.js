import { Batch } from "../batch/batch.model.js";
import { Order } from "../order/order.model.js";
import { Payment } from "./payment.model.js";
import {
  SSLC_STORE_ID,
  SSLC_STORE_PASSWORD,
  SSLC_BASE_URL,
  SERVER_URL,
  FRONTEND_URL,
} from "../../config/env.js";

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  err.expose = true; // SSLCommerz messages are meant for the client
  return err;
}

/* ==================================================================
   SSLCommerz init (sandbox by default)
================================================================== */

/**
 * Starts a hosted checkout for an order. Returns the gateway URL to redirect
 * the buyer to. Throws a 5xx HTTP error when the gateway is unreachable or
 * not configured — the caller deletes the freshly created order and answers
 * 502 to the client.
 */
export async function initPayment(order, batch) {
  if (!SSLC_STORE_ID || !SSLC_STORE_PASSWORD) {
    throw httpError(
      503,
      "SSLCommerz is not configured (SSLC_STORE_ID / SSLC_STORE_PASSWORD missing)",
    );
  }

  const body = new URLSearchParams({
    store_id: SSLC_STORE_ID,
    store_passwd: SSLC_STORE_PASSWORD,
    total_amount: String(order.totalAmount),
    currency: "BDT",
    tran_id: order.tranId,
    success_url: `${SERVER_URL}/payments/success`,
    fail_url: `${SERVER_URL}/payments/fail`,
    cancel_url: `${SERVER_URL}/payments/cancel`,
    cus_name: order.buyerName || "Customer",
    cus_email: order.buyerEmail || "",
    cus_add1: order.deliveryAddress || "",
    cus_city: order.deliveryDistrict || "",
    cus_country: "Bangladesh",
    cus_phone: order.buyerPhone || "",
    shipping_method: "NO",
    product_name: batch?.title || order.batchTitle || "Harvest pre-order",
    product_category: batch?.category || "Farm produce",
    product_profile: "general",
    value_a: String(order._id),
    value_b: order.buyerEmail || "",
    value_c: String(order.batchId),
  });

  const res = await fetch(`${SSLC_BASE_URL}/gwprocess/v4/api.php`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });

  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.GatewayPageURL) {
    throw httpError(
      502,
      data?.failedreason || data?.status || "SSLCommerz initialization failed",
    );
  }
  return data.GatewayPageURL;
}

/* ==================================================================
   SSLCommerz validation + callbacks
================================================================== */

async function validatePayment(valId) {
  const url =
    `${SSLC_BASE_URL}/validator/api/validationserverAPI.php` +
    `?val_id=${encodeURIComponent(valId)}` +
    `&store_id=${encodeURIComponent(SSLC_STORE_ID)}` +
    `&store_passwd=${encodeURIComponent(SSLC_STORE_PASSWORD)}` +
    `&format=json`;
  const res = await fetch(url);
  return res.json();
}

/** Amounts arrive as strings ("1500.00") — compare at paisa precision. */
function sameAmount(a, b) {
  const left = Number(a);
  const right = Number(b);
  if (!Number.isFinite(left) || !Number.isFinite(right)) return false;
  return Math.round(left * 100) === Math.round(right * 100);
}

/** Insert at most one payment row per (tranId, status). */
async function recordPaymentOnce(fields) {
  const exists = await Payment.exists({
    tranId: fields.tranId,
    status: fields.status,
  });
  if (exists) return null;
  try {
    return await Payment.create(fields);
  } catch (err) {
    /* Two callbacks raced past the exists() check — the unique index on
       (tranId, status) is the real guard; treat the duplicate as success. */
    if (err?.code === 11000) return null;
    throw err;
  }
}

const frontendUrl = (path, params) => {
  const query = new URLSearchParams(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null),
  );
  return `${FRONTEND_URL}${path}?${query.toString()}`;
};

/**
 * GET|POST /api/payments/success — SSLCommerz redirect target.
 *
 * Challenge 4: stock is decremented with ONE atomic findOneAndUpdate that
 * requires status:'open' AND availableKg >= ordered qty. A read-modify-write
 * in JS would oversell under concurrent checkouts.
 */
export async function processSuccess(valId, tranId) {
  const id = String(tranId || "").trim();
  if (!id) return frontendUrl("/payment/fail", { reason: "missing-tran-id" });

  const order = await Order.findOne({ tranId: id });
  if (!order) return frontendUrl("/payment/fail", { reason: "not-found" });

  /* Idempotency: a second hit after a successful payment must not decrement
     stock again. */
  if (order.paymentStatus === "paid") {
    return successUrl(order);
  }
  /* Oversold orders already redirected once with soldOut=1. */
  if (order.paymentStatus === "refund_pending") {
    return frontendUrl("/payment/success", {
      soldOut: 1,
      tranId: order.tranId,
      amount: order.totalAmount,
    });
  }

  const valueId = String(valId || "").trim();
  if (!valueId) return failOrder(order, "missing-val-id");

  let data = null;
  try {
    data = await validatePayment(valueId);
  } catch {
    data = null;
  }

  const valid =
    data &&
    data.status === "VALID" &&
    String(data.tran_id) === String(order.tranId) &&
    sameAmount(data.amount, order.totalAmount);

  if (!valid) return failOrder(order, "validation-failed");

  /* Atomic stock decrement — never read availableKg into JS first. */
  const updatedBatch = await Batch.findOneAndUpdate(
    {
      _id: order.batchId,
      status: "open",
      availableKg: { $gte: order.quantityKg },
    },
    { $inc: { availableKg: -order.quantityKg } },
    { returnDocument: "after" },
  );

  const paymentFields = {
    orderId: order._id,
    batchId: order.batchId,
    tranId: order.tranId,
    valId: valueId,
    amount: order.totalAmount,
    currency: "BDT",
    status: "VALID",
    cardType: data.cardType || "",
    buyerEmail: order.buyerEmail,
    operatorEmail: order.operatorEmail,
    cropName: order.cropName,
  };

  if (updatedBatch) {
    order.status = "confirmed";
    order.paymentStatus = "paid";
    await order.save();
    await recordPaymentOnce(paymentFields);
    return frontendUrl("/payment/success", {
      tranId: order.tranId,
      valId: valueId,
      amount: order.totalAmount,
    });
  }

  /* Batch sold out or no longer open: the money is in, the stock is not.
     Keep the VALID payment row (the refund hangs off it) and tell the client. */
  order.status = "cancelled";
  order.paymentStatus = "refund_pending";
  await order.save();
  await recordPaymentOnce(paymentFields);
  return frontendUrl("/payment/success", {
    soldOut: 1,
    tranId: order.tranId,
    amount: order.totalAmount,
  });
}

/** Shared by validation failure and the /fail callback. */
async function failOrder(order, reason) {
  if (order.paymentStatus !== "paid") {
    order.status = "failed"; // paymentStatus stays 'unpaid'
    await order.save();
    await recordPaymentOnce({
      orderId: order._id,
      batchId: order.batchId,
      tranId: order.tranId,
      amount: order.totalAmount,
      currency: "BDT",
      status: "FAILED",
      buyerEmail: order.buyerEmail,
      operatorEmail: order.operatorEmail,
      cropName: order.cropName,
    });
  }
  return frontendUrl("/payment/fail", {
    tranId: order.tranId,
    ...(reason ? { reason } : {}),
  });
}

export async function processFail(tranId) {
  const id = String(tranId || "").trim();
  if (!id) return frontendUrl("/payment/fail", { reason: "missing-tran-id" });
  const order = await Order.findOne({ tranId: id });
  if (!order) return frontendUrl("/payment/fail", { reason: "not-found" });
  return failOrder(order);
}

export async function processCancel(tranId) {
  const id = String(tranId || "").trim();
  if (!id) return frontendUrl("/payment/cancel", { reason: "missing-tran-id" });
  const order = await Order.findOne({ tranId: id });
  if (!order) return frontendUrl("/payment/cancel", { reason: "not-found" });

  if (order.paymentStatus !== "paid") {
    order.status = "failed";
    await order.save();
    await recordPaymentOnce({
      orderId: order._id,
      batchId: order.batchId,
      tranId: order.tranId,
      amount: order.totalAmount,
      currency: "BDT",
      status: "CANCELLED",
      buyerEmail: order.buyerEmail,
      operatorEmail: order.operatorEmail,
      cropName: order.cropName,
    });
  }
  return frontendUrl("/payment/cancel", { tranId: order.tranId });
}

/* The success redirect always lands on the same page, with or without a
   stored valId hint (idempotent re-visits). */
function successUrl(order, valIdHint) {  return frontendUrl("/payment/success", {
    tranId: order.tranId,
    valId: valIdHint,
    amount: order.totalAmount,
  });
}
