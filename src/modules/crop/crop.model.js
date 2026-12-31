import mongoose from "mongoose";

/** Shared with the batch model — the crop's category drives batch filters
    and the admin revenue chart. */
export const CROP_CATEGORIES = [
  "Fruit",
  "Vegetable",
  "Rice & Grain",
  "Fish",
  "Honey & Dairy",
  "Spice",
];

const cropSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    category: { type: String, required: true, enum: CROP_CATEGORIES },
    image: String,
    season: String,
    description: String,
    isActive: { type: Boolean, default: true },
    createdAt: { type: Date, default: Date.now },
  },
  { collection: "crops", versionKey: false },
);

export const Crop = mongoose.models.Crop || mongoose.model("Crop", cropSchema);
