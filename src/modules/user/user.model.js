import mongoose from "mongoose";

/* ------------------------------------------------------------------
   BetterAuth owns the `user` collection (email/password sign-up, session
   handling, its own `id`/`emailVerified`/`updatedAt` fields). This model
   maps that collection so the API can read and update profile fields —
   `strict: false` lets BetterAuth's own fields pass through untouched.
------------------------------------------------------------------ */

const userSchema = new mongoose.Schema(
  {
    name: String,
    email: String,
    image: String,
    role: {
      type: String,
      enum: ["user", "operator", "admin"],
      default: "user",
    },
    phone: String,
    district: String,
    address: String,
    farmName: String,
    isVerified: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now },
  },
  {
    collection: "user",
    strict: false, // BetterAuth fields (password, sessions, …) pass through
    versionKey: false,
  },
);

export const User = mongoose.models.User || mongoose.model("User", userSchema);
