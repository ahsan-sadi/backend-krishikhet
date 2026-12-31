import mongoose from "mongoose";

const orderSchema = new mongoose.Schema(
  {
    batchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Batch",
      required: true,
      index: true,
    },
    batchTitle: String,
    cropName: String,
    image: String,
    harvestDate: Date,
    operatorEmail: String,
    farmName: String,
    buyerName: String,
    buyerEmail: { type: String, required: true, index: true },
    buyerPhone: String,
    deliveryAddress: String,
    deliveryDistrict: String,
    quantityKg: { type: Number, required: true },
    pricePerKg: { type: Number, required: true },
    deliveryCharge: { type: Number, default: 0 },
    totalAmount: { type: Number, required: true },
    status: {
      type: String,
      enum: ["pending", "confirmed", "dispatched", "delivered", "failed", "cancelled"],
      default: "pending",
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ["unpaid", "paid", "refund_pending"],
      default: "unpaid",
      index: true,
    },
    tranId: { type: String, required: true, unique: true },
    createdAt: { type: Date, default: Date.now },
  },
  { collection: "orders", versionKey: false },
);

export const Order =
  mongoose.models.Order || mongoose.model("Order", orderSchema);
