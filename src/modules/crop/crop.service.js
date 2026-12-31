import { Crop } from "./crop.model.js";
import { Batch } from "../batch/batch.model.js";

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

/** Public catalogue: only crops an admin has left active. */
export async function listActiveCrops() {
  return Crop.find({ isActive: true }).sort({ name: 1 }).lean();
}

/** Admin view: every crop, active or not. */
export async function listAllCrops() {
  return Crop.find({}).sort({ createdAt: -1 }).lean();
}

export async function getCropById(id) {
  return Crop.findById(id).lean();
}

export async function createCrop(data) {
  try {
    return await Crop.create({
      name: data.name,
      category: data.category,
      image: data.image,
      season: data.season,
      description: data.description,
      isActive: data.isActive ?? true,
    });
  } catch (err) {
    if (err?.code === 11000) {
      throw httpError(409, "A crop with this name already exists");
    }
    throw err;
  }
}

export async function updateCrop(id, data) {
  const allowed = ["name", "category", "image", "season", "description"];
  const updates = {};
  for (const key of allowed) {
    if (data[key] !== undefined) updates[key] = data[key];
  }
  if (!Object.keys(updates).length) throw httpError(400, "Nothing to update");

  try {
    const crop = await Crop.findByIdAndUpdate(id, updates, {
      returnDocument: "after",
      runValidators: true,
    }).lean();
    if (!crop) throw httpError(404, "Crop not found");
    return crop;
  } catch (err) {
    if (err?.code === 11000) {
      throw httpError(409, "A crop with this name already exists");
    }
    throw err;
  }
}

export async function setCropStatus(id, isActive) {
  const crop = await Crop.findByIdAndUpdate(
    id,
    { isActive: Boolean(isActive) },
    { returnDocument: "after" },
  ).lean();
  if (!crop) throw httpError(404, "Crop not found");
  return crop;
}

/** Batches keep a snapshot of cropName/category, but a live cropId — so a
    crop that is referenced by any batch can only be deactivated, not deleted. */
export async function deleteCrop(id) {
  const used = await Batch.exists({ cropId: id });
  if (used) {
    throw httpError(
      409,
      "Crop is used by existing batches and cannot be deleted. Deactivate it instead.",
    );
  }
  const result = await Crop.findByIdAndDelete(id);
  if (!result) throw httpError(404, "Crop not found");
  return { deleted: true };
}
