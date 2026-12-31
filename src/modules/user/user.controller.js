import { User } from "./user.model.js";
import { asyncHandler } from "../../utils/asyncHandler.js";

/* Profile fields a user may edit about themselves. email, role and
   isVerified are deliberately NOT here — those are server/admin concerns
   (role and verification are changed via /api/admin). */
const EDITABLE = ["name", "phone", "district", "address", "farmName", "image"];

/** PATCH /api/profile — update the signed-in user's own profile. */
export const updateProfile = asyncHandler(async (req, res) => {
  const updates = {};
  for (const key of EDITABLE) {
    if (req.body?.[key] !== undefined) updates[key] = req.body[key];
  }
  if (!Object.keys(updates).length) {
    return res.status(400).json({ error: "Nothing to update" });
  }

  const profile = await User.findByIdAndUpdate(
    req.user._id,
    { $set: updates },
    { returnDocument: "after", runValidators: true },
  ).lean();

  if (!profile) return res.status(404).json({ error: "User not found" });
  res.json({ profile });
});

/** GET /api/profile — the signed-in user's profile (extra convenience). */
export const getProfile = asyncHandler(async (req, res) => {
  const profile = await User.findById(req.user._id).lean();
  if (!profile) return res.status(404).json({ error: "User not found" });
  res.json({ profile });
});
