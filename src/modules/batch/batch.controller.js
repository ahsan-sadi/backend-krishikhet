import { asyncHandler } from "../../utils/asyncHandler.js";
import * as batchService from "./batch.service.js";

/** GET /api/batches — public list: search/filter/sort/pagination. */
export const listBatches = asyncHandler(async (req, res) => {
  const result = await batchService.listBatches(req.query || {});
  res.json(result);
});

/** GET /api/batches/mine — the operator's own batches (token identity). */
export const listMyBatches = asyncHandler(async (req, res) => {
  const batches = await batchService.listMyBatches(req.user, req.query.status);
  res.json({ batches });
});

/** GET /api/batches/:id — public, any status. */
export const getBatch = asyncHandler(async (req, res) => {
  const batch = await batchService.getBatchById(req.params.id);
  res.json({ batch });
});

/** POST /api/batches — verified operator creates a pre-order batch. */
export const createBatch = asyncHandler(async (req, res) => {
  const batch = await batchService.createBatch(req.body || {}, req.user);
  res.status(201).json({ batch });
});

/** PATCH /api/batches/:id — owner edits an open batch. */
export const updateBatch = asyncHandler(async (req, res) => {
  const batch = await batchService.updateBatch(req.params.id, req.body || {}, req.user);
  res.json({ batch });
});

/** DELETE /api/batches/:id — owner deletes a batch without confirmed orders. */
export const deleteBatch = asyncHandler(async (req, res) => {
  const result = await batchService.deleteBatch(req.params.id, req.user);
  res.json(result);
});

/** PATCH /api/batches/:id/status — owner runs a legal status transition. */
export const changeBatchStatus = asyncHandler(async (req, res) => {
  const { status } = req.body || {};
  if (!status) return res.status(400).json({ error: "status is required" });
  const batch = await batchService.changeBatchStatus(
    req.params.id,
    status,
    req.user,
  );
  res.json({ batch });
});

/** GET /api/batches/:id/orders — owner view + summary. */
export const getBatchOrders = asyncHandler(async (req, res) => {
  const result = await batchService.getBatchOrders(req.params.id, req.user);
  res.json(result);
});

/** GET /api/operator/stats — owner dashboard numbers (aggregation). */
export const getOperatorStats = asyncHandler(async (req, res) => {
  const stats = await batchService.getOperatorStats(req.user);
  res.json(stats);
});
