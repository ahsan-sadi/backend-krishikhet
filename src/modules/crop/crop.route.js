import { Router } from "express";
import { verifyToken, verifyAdmin } from "../../middlewares/auth.js";
import * as cropController from "./crop.controller.js";

const router = Router();

/* Public catalogue first — `/all` is a literal and would otherwise be
   swallowed by a `/:id` style route. */
router.get("/", cropController.listCrops);
router.get("/all", verifyToken, verifyAdmin, cropController.listAllCrops);

router.post("/", verifyToken, verifyAdmin, cropController.createCrop);
router.patch("/:id/status", verifyToken, verifyAdmin, cropController.updateCropStatus);
router.patch("/:id", verifyToken, verifyAdmin, cropController.updateCrop);
router.delete("/:id", verifyToken, verifyAdmin, cropController.deleteCrop);

export default router;
