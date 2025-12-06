// backend/models/Appointment.js
const mongoose = require('mongoose');

const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/; // HH:MM 24-hour

const appointmentSchema = new mongoose.Schema({
  patient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  doctor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Doctor',
    required: true
  },
  hospital: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Hospital',
    required: false,
    default: null
  },
  tenant_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Hospital',
    required: false,
    default: null
  },
  appointmentDate: {
    type: Date,
    required: true
  },
  appointmentTime: {
    type: String,
    required: true,
    validate: {
      validator: v => timeRegex.test(v),
      message: props => `${props.value} is not a valid time (expected HH:MM)`
    }
  },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'completed', 'cancelled'],
    default: 'pending'
  },
  consultationType: {
    // choose one consistent shape in your app: here I use 'video' | 'inperson'
    type: String,
    enum: ['video', 'inperson'],
    default: 'video'
  },
  videoRoomId: { type: String, default: null },
  symptoms: { type: String, default: '' },
  diagnosis: { type: String, default: '' },
  prescription: { type: String, default: '' },
  prescriptionPDF: { type: String, default: null },
  notes: { type: String, default: '' },

  // who reserved/confirmed (useful for doctor confirming)
  reservedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  confirmedAt: { type: Date, default: null }

}, {
  timestamps: true
});

// compound index to speed up common queries
appointmentSchema.index({ appointmentDate: 1, appointmentTime: 1 });
appointmentSchema.index({ doctor: 1, appointmentDate: 1, appointmentTime: 1 });

module.exports = mongoose.model('Appointment', appointmentSchema);
