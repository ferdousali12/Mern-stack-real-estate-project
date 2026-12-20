import mongoose from "mongoose";

const revokedSessionSchema = new mongoose.Schema({
  _id: String,
  expiresAt: { type: Date, required: true, expires: 0 },
});

export default mongoose.model("RevokedSession", revokedSessionSchema);
