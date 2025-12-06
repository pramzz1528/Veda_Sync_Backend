const express = require('express');
const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const SOSAlert = require('../models/SOSAlert');
const {    } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/analytics/dashboard
// @desc    Get analytics dashboard data
// @access  Private (Hospital Admin - hospital view, Super Admin - global view)
router.get('/dashboard',    async (req, res) => {
  try {
    let query = {};
    
    // Filter by tenant for hospital admin
    if (req.user.role === 'hospital_admin') {
      query.tenant_id = req.tenant_id;
    }

    // Get appointment statistics
    const totalAppointments = await Appointment.countDocuments(query);
    const pendingAppointments = await Appointment.countDocuments({ ...query, status: 'pending' });
    const completedAppointments = await Appointment.countDocuments({ ...query, status: 'completed' });
    
    // Get doctor statistics
    let doctorQuery = {};
    if (req.user.role === 'hospital_admin') {
      doctorQuery.tenant_id = req.tenant_id;
    }
    const totalDoctors = await Doctor.countDocuments(doctorQuery);
    const availableDoctors = await Doctor.countDocuments({ ...doctorQuery, isAvailable: true });

    // Get SOS statistics (only for hospital admin's hospital)
    let sosQuery = {};
    if (req.user.role === 'hospital_admin') {
      sosQuery.hospital = req.tenant_id;
    }
    const totalSOS = await SOSAlert.countDocuments(sosQuery);
    const activeSOS = await SOSAlert.countDocuments({ ...sosQuery, status: 'active' });

    // Recent appointments
    const recentAppointments = await Appointment.find(query)
      .populate('patient', 'profile')
      .populate('doctor', 'specialization')
      .sort({ createdAt: -1 })
      .limit(10);

    res.json({
      appointments: {
        total: totalAppointments,
        pending: pendingAppointments,
        completed: completedAppointments
      },
      doctors: {
        total: totalDoctors,
        available: availableDoctors
      },
      sos: {
        total: totalSOS,
        active: activeSOS
      },
      recentAppointments
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;

