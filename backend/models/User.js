// models/User.js
const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: String,
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true }, // plaintext per your request (insecure for production)
  role: { type: String, enum: ['patient','doctor','hospital_admin','super_admin'], default: 'patient' },
  tenant_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', default: null },
  hospital_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', default: null },
  isActive: { type: Boolean, default: true },
  profile: { type: Object, default: {} }
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
