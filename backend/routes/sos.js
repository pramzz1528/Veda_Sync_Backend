const express = require('express');
const { body, validationResult } = require('express-validator');
const SOSAlert = require('../models/SOSAlert');
const Doctor = require('../models/Doctor');
const Hospital = require('../models/Hospital');
const Patient = require('../models/Patient');
const {   } = require('../middleware/auth');

const router = express.Router();

// @route   POST /api/sos/trigger
// @desc    Trigger SOS emergency alert
// @access  Private (Patient)
router.post('/trigger',   [
  body('latitude').isFloat(),
  body('longitude').isFloat()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { latitude, longitude } = req.body;

    // Get patient's Smart Health Passport
    const patient = await Patient.findOne({ user: req.user._id });
    if (!patient) {
      return res.status(404).json({ message: 'Patient profile not found' });
    }

    // Find Allopathic Emergency Doctors within 5km (Safety Override - bypasses user preference)
    const emergencyHospitals = await Hospital.find({
      location: {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [parseFloat(longitude), parseFloat(latitude)]
          },
          $maxDistance: 5000 // 5km in meters
        }
      },
      medicalSystem: { $in: ['allopathy', 'both'] },
      isVerified: true
    }).select('_id');

    const hospitalIds = emergencyHospitals.map(h => h._id);

    // Find emergency doctors
    const emergencyDoctors = await Doctor.find({
      tenant_id: { $in: hospitalIds },
      medicalSystem: 'allopathy',
      isEmergencyDoctor: true,
      isAvailable: true
    }).populate('user', 'profile email phone')
      .populate('tenant_id', 'name address location');

    if (emergencyDoctors.length === 0) {
      return res.status(404).json({ message: 'No emergency doctors available in your area' });
    }

    // Create SOS Alert
    const sosAlert = new SOSAlert({
      patient: req.user._id,
      location: {
        type: 'Point',
        coordinates: [parseFloat(longitude), parseFloat(latitude)]
      },
      smartHealthPassport: patient.smartHealthPassport,
      status: 'active'
    });

    await sosAlert.save();

    // Emit real-time alert via Socket.io
    const io = req.app.get('io');
    if (io) {
      emergencyDoctors.forEach(doctor => {
        io.to(`doctor-${doctor._id}`).emit('sos-alert', {
          alertId: sosAlert._id,
          patient: {
            id: req.user._id,
            name: req.user.profile?.name,
            location: { latitude, longitude }
          },
          smartHealthPassport: sosAlert.smartHealthPassport,
          timestamp: new Date()
        });
      });
    }

    res.status(201).json({
      alertId: sosAlert._id,
      message: 'SOS alert triggered',
      availableDoctors: emergencyDoctors.length,
      doctors: emergencyDoctors.map(d => ({
        id: d._id,
        name: d.user.profile?.name,
        hospital: d.tenant_id.name,
        contact: d.user.profile?.phone
      }))
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   POST /api/sos/:id/accept
// @desc    Doctor accepts SOS alert
// @access  Private (Doctor)
router.post('/:id/accept',   async (req, res) => {
  try {
    const sosAlert = await SOSAlert.findById(req.params.id);
    
    if (!sosAlert) {
      return res.status(404).json({ message: 'SOS alert not found' });
    }

    if (sosAlert.status !== 'active') {
      return res.status(400).json({ message: 'Alert is no longer active' });
    }

    const doctor = await Doctor.findOne({ user: req.user._id });
    if (!doctor || !doctor.isEmergencyDoctor) {
      return res.status(403).json({ message: 'Only emergency doctors can accept SOS alerts' });
    }

    sosAlert.status = 'accepted';
    sosAlert.acceptedBy = doctor._id;
    sosAlert.hospital = doctor.tenant_id;
    sosAlert.respondedAt = new Date();

    await sosAlert.save();

    // Emit update to patient
    const io = req.app.get('io');
    if (io) {
      io.to(`patient-${sosAlert.patient}`).emit('sos-accepted', {
        alertId: sosAlert._id,
        doctor: {
          id: doctor._id,
          name: req.user.profile?.name,
          hospital: doctor.tenant_id
        }
      });
    }

    res.json({
      message: 'SOS alert accepted',
      alert: sosAlert,
      patientLocation: sosAlert.location.coordinates
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   GET /api/sos/alerts
// @desc    Get SOS alerts (for doctors)
// @access  Private (Doctor)
router.get('/alerts',   async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ user: req.user._id });
    if (!doctor || !doctor.isEmergencyDoctor) {
      return res.status(403).json({ message: 'Only emergency doctors can view SOS alerts' });
    }

    const alerts = await SOSAlert.find({
      status: { $in: ['active', 'accepted'] },
      acceptedBy: doctor._id
    })
    .populate('patient', 'profile email')
    .sort({ createdAt: -1 })
    .limit(20);

    res.json(alerts);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   PUT /api/sos/:id/complete
// @desc    Mark SOS alert as completed
// @access  Private (Doctor)
router.put('/:id/complete',   async (req, res) => {
  try {
    const sosAlert = await SOSAlert.findById(req.params.id);
    
    if (!sosAlert) {
      return res.status(404).json({ message: 'SOS alert not found' });
    }

    const doctor = await Doctor.findOne({ user: req.user._id });
    if (sosAlert.acceptedBy.toString() !== doctor._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    sosAlert.status = 'completed';
    sosAlert.completedAt = new Date();
    await sosAlert.save();

    res.json({ message: 'SOS alert completed', alert: sosAlert });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;

