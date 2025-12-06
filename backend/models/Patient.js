const mongoose = require('mongoose');

const patientSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  smartHealthPassport: {
    bloodGroup: String,
    allergies: [String],
    currentMedications: [String],
    chronicConditions: [String],
    emergencyContact: {
      name: String,
      phone: String,
      relation: String
    },
    encrypted: {
      type: Boolean,
      default: true
    }
  },
  medicalHistory: [{
    date: Date,
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor'
    },
    hospital: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hospital'
    },
    diagnosis: String,
    prescription: String,
    prescriptionPDF: String,
    notes: String
  }],
  preferredMedicalSystem: {
    type: String,
    enum: ['allopathy', 'ayurveda'],
    default: 'allopathy'
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Patient', patientSchema);

