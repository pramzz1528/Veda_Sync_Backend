// models/Hospital.js
const mongoose = require('mongoose');

const HospitalSchema = new mongoose.Schema({
  name: { type: String, required: true },
  address: { type: Object },
  city: { type: String },
  state: { type: String },
  phone: { type: String },
  email: { type: String },
  // Optional separate numeric lat/lng
  latitude: { type: Number },
  longitude: { type: Number },
  // Recommended: GeoJSON location for geospatial queries
  location: {
    type: {
      type: String,
      enum: ['Point'],
      // default: 'Point'
    },
    coordinates: {
      type: [Number], // [lng, lat]
      default: undefined
    }
  },
  createdAt: { type: Date, default: Date.now }
});

// Add a 2dsphere index if you plan geospatial queries
HospitalSchema.index({ location: '2dsphere' });

module.exports = mongoose.model('Hospital', HospitalSchema);
