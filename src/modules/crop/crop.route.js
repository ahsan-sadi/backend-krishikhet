import { Router } from "express";
import { verifyAdmin } from "../../middlewares/auth.js";
import * as cropController from "./crop.controller.js";

const router = Router();

/* Public catalogue first — `/all` is a literal and would otherwise be
   swallowed by a `/:id` style route. */
router.get("/", cropController.listCrops);
router.get("/all", verifyAdmin, cropController.listAllCrops);

router.post("/", verifyAdmin, cropController.createCrop);
router.patch("/:id/status", verifyAdmin, cropController.updateCropStatus);
router.patch("/:id", verifyAdmin, cropController.updateCrop);
router.delete("/:id", verifyAdmin, cropController.deleteCrop);

export default router;
