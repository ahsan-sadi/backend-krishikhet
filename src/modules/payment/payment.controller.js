import { asyncHandler } from "../../utils/asyncHandler.js";
import { Payment } from "./payment.model.js";
import * as paymentService from "./payment.service.js";

/* SSLCommerz may deliver callbacks as GET (redirect) or POST (server-to-
   server form) — read val_id / tran_id from whichever carries them. */
function readParams(req) {
  const body = req.body || {};
  return {
    valId: req.query.val_id ?? body.val_id,
    tranId: req.query.tran_id ?? body.tran_id,
  };
}

/** GET|POST /api/payments/success — validate + atomic stock decrement. */
export const success = asyncHandler(async (req, res) => {
  const { valId, tranId } = readParams(req);
  const redirect = await paymentService.processSuccess(valId, tranId);
  res.redirect(redirect);
});

/** GET|POST /api/payments/fail — mark failed, record FAILED payment. */
export const fail = asyncHandler(async (req, res) => {
  const { tranId } = readParams(req);
  const redirect = await paymentService.processFail(tranId);
  res.redirect(redirect);
});

/** GET|POST /api/payments/cancel — mark failed, record CANCELLED payment. */
export const cancel = asyncHandler(async (req, res) => {
  const { tranId } = readParams(req);
  const redirect = await paymentService.processCancel(tranId);
  res.redirect(redirect);
});

/** GET /api/payments/my — the signed-in buyer's payment history. */
export const listMyPayments = asyncHandler(async (req, res) => {
  const payments = await Payment.find({ buyerEmail: req.user.email })
    .sort({ createdAt: -1 })
    .lean();
  res.json({ payments });
});
