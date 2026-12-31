import mongoose from "mongoose";
import { CROP_CATEGORIES } from "../crop/crop.model.js";

const batchSchema = new mongoose.Schema(
  {
    cropId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Crop",
      required: true,
    },
    cropName: { type: String, required: true, trim: true },
    category: { type: String, required: true, enum: CROP_CATEGORIES },
    title: { type: String, required: true, trim: true },
    description: String,
    image: String,
    district: { type: String, required: true, trim: true },
    harvestDate: { type: Date, required: true },
    totalKg: { type: Number, required: true, min: 0 },
    availableKg: { type: Number, required: true, min: 0 },
    pricePerKg: { type: Number, required: true, min: 0 },
    minOrderKg: { type: Number, required: true, min: 0 },
    deliveryCharge: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ["open", "dispatched", "delivered", "cancelled"],
      default: "open",
    },
    operatorName: String,
    operatorEmail: { type: String, index: true },
    farmName: String,
    createdAt: { type: Date, default: Date.now },
  },
  { collection: "batches", versionKey: false },
);

/* Public browse: status+stock for the home/latest sections. */
batchSchema.index({ status: 1, availableKg: -1 });
batchSchema.index({ category: 1 });
batchSchema.index({ district: 1 });
batchSchema.index({ createdAt: -1 });

export const Batch =
  mongoose.models.Batch || mongoose.model("Batch", batchSchema);
