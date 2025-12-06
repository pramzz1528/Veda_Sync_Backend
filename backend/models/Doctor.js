// models/Doctor.js
const mongoose = require('mongoose');

const doctorSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  tenant_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital',  },

  specialization: { type: String, required: true },
  specializationMalayalam: String,
  department: { type: String },
  departmentMalayalam: String,

  medicalSystem: {
    type: String,
    enum: ['allopathy', 'ayurveda', 'both'],
    default: 'allopathy'
  },

  qualification: [String],
  experience: { type: Number, default: 0 },
  consultationFee: { type: Number, default: 0 },

  schedule: { type: Object, default: {} },

  isEmergencyDoctor: { type: Boolean, default: false },
  isAvailable: { type: Boolean, default: true },

  // simple address fields (keep)
  address: { type: String },
  city: { type: String },
  state: { type: String },

}, { timestamps: true });

module.exports = mongoose.model('Doctor', doctorSchema);
