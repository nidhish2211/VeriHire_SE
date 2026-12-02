const mongoose = require('mongoose');

const flagSchema = new mongoose.Schema({
  rule: { type: String, required: true },
  severity: { type: String, required: true, enum: ['low', 'medium', 'high'] },
  label: { type: String, required: true },
}, { _id: false });

const verificationSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, trim: true, maxlength: 160 },
  company: { type: String, trim: true, maxlength: 160 },
  verdict: { type: String, required: true, enum: ['LIKELY FAKE', 'SUSPICIOUS', 'looks OK', 'NOT ENOUGH TEXT'] },
  model_band: { type: String, required: true, enum: ['LIKELY FAKE', 'SUSPICIOUS', 'looks OK'] },
  fake_probability: { type: Number, required: true, min: 0, max: 1 },
  words: { type: Number, required: true, min: 0, validate: Number.isInteger },
  flags: { type: [flagSchema], required: true },
  modelVersion: { type: String, required: true },
}, { timestamps: true });

verificationSchema.index({ owner: 1, createdAt: -1, _id: -1 });
module.exports = mongoose.model('Verification', verificationSchema);
