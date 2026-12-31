import { asyncHandler } from "../../utils/asyncHandler.js";
import * as cropService from "./crop.service.js";

/** GET /api/crops — public active catalogue. */
export const listCrops = asyncHandler(async (req, res) => {
  const crops = await cropService.listActiveCrops();
  res.json({ crops });
});

/** GET /api/crops/all — admin: every crop incl. inactive. */
export const listAllCrops = asyncHandler(async (req, res) => {
  const crops = await cropService.listAllCrops();
  res.json({ crops });
});

/** POST /api/crops — admin creates a crop. */
export const createCrop = asyncHandler(async (req, res) => {
  const { name, category } = req.body || {};
  if (!name || !String(name).trim()) {
    return res.status(400).json({ error: "name is required" });
  }
  if (!category) {
    return res.status(400).json({ error: "category is required" });
  }
  const crop = await cropService.createCrop(req.body);
  res.status(201).json({ crop });
});

/** PATCH /api/crops/:id — admin edits a crop. */
export const updateCrop = asyncHandler(async (req, res) => {
  const crop = await cropService.updateCrop(req.params.id, req.body || {});
  res.json({ crop });
});

/** PATCH /api/crops/:id/status — admin activates/deactivates a crop. */
export const updateCropStatus = asyncHandler(async (req, res) => {
  const { isActive } = req.body || {};
  if (typeof isActive !== "boolean") {
    return res.status(400).json({ error: "isActive must be a boolean" });
  }
  const crop = await cropService.setCropStatus(req.params.id, isActive);
  res.json({ crop });
});

/** DELETE /api/crops/:id — admin deletes an unreferenced crop. */
export const deleteCrop = asyncHandler(async (req, res) => {
  const result = await cropService.deleteCrop(req.params.id);
  res.json(result);
});
