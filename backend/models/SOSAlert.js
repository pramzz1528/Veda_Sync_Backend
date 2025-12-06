const mongoose = require('mongoose');

const sosAlertSchema = new mongoose.Schema({
  patient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  location: {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point'
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      required: true
    }
  },
  status: {
    type: String,
    enum: ['active', 'accepted', 'completed', 'cancelled'],
    default: 'active'
  },
  acceptedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Doctor'
  },
  hospital: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Hospital'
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
    }
  },
  respondedAt: Date,
  completedAt: Date
}, {
  timestamps: true
});

sosAlertSchema.index({ location: '2dsphere' });

module.exports = mongoose.model('SOSAlert', sosAlertSchema);

