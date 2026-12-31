import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema(
  {
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      required: true,
      index: true,
    },
    batchId: { type: mongoose.Schema.Types.ObjectId, ref: "Batch", index: true },
    tranId: { type: String, required: true, index: true },
    valId: String,
    amount: { type: Number, required: true },
    currency: { type: String, default: "BDT" },
    status: {
      type: String,
      enum: ["VALID", "FAILED", "CANCELLED"],
      required: true,
      index: true,
    },
    cardType: String,
    buyerEmail: { type: String, index: true },
    operatorEmail: String,
    cropName: String,
    createdAt: { type: Date, default: Date.now },
  },
  { collection: "payments", versionKey: false },
);

/* One payment record per (tranId, status): callbacks are idempotent-ish and
   must not insert duplicates when SSLCommerz hits us twice. */
paymentSchema.index({ tranId: 1, status: 1 }, { unique: true });

export const Payment =
  mongoose.models.Payment || mongoose.model("Payment", paymentSchema);
