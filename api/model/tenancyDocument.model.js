import mongoose from "mongoose";

const schema = new mongoose.Schema({
  tenancyRef: { type: mongoose.Schema.Types.ObjectId, ref: "Tenancy", required: true, index: true },
  name: { type: String, required: true, maxlength: 160 },
  filename: { type: String, required: true },
  contentType: { type: String, required: true },
  data: { type: Buffer, required: true, select: false },
}, { timestamps: true });

export default mongoose.model("TenancyDocument", schema);
