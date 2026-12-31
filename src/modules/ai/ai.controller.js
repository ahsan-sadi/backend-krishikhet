import { asyncHandler } from "../../utils/asyncHandler.js";
import * as aiService from "./ai.service.js";

/** POST /api/ai/assistant — buyer chat grounded in open batches. */
export const assistant = asyncHandler(async (req, res) => {
  const { message } = req.body || {};
  if (!message || !String(message).trim()) {
    return res.status(400).json({ error: "message is required" });
  }
  const reply = await aiService.getAssistantReply(message);
  res.json({ reply });
});

/** POST /api/ai/crop-tips — storage tips + Bangladeshi recipes. */
export const cropTips = asyncHandler(async (req, res) => {
  const { cropName, category } = req.body || {};
  if (!cropName || !String(cropName).trim()) {
    return res.status(400).json({ error: "cropName is required" });
  }
  const reply = await aiService.getCropTips(cropName, category);
  res.json({ reply });
});

/** POST /api/ai/batch-description — 60-90 word listing copy. */
export const batchDescription = asyncHandler(async (req, res) => {
  const { cropName } = req.body || {};
  if (!cropName || !String(cropName).trim()) {
    return res.status(400).json({ error: "cropName is required" });
  }
  const reply = await aiService.getBatchDescription(req.body || {});
  res.json({ reply });
});

/** POST /api/ai/price-suggestion — DB stats + one fair price. */
export const priceSuggestion = asyncHandler(async (req, res) => {
  const { cropId } = req.body || {};
  if (!cropId) return res.status(400).json({ error: "cropId is required" });
  const result = await aiService.getPriceSuggestion(req.body || {});
  res.json(result);
});
