const express = require("express");
const router = express.Router();
const Appointment = require("../models/Appointment");
const Doctor = require("../models/Doctor");
const auth = require("../middleware/auth");

// CREATE APPOINTMENT
router.post("/", auth, async (req, res) => {
  try {
    const { doctorid, appointmentDate, appointmentTime, symptoms } = req.body;

    if (!doctorid || !appointmentDate || !appointmentTime) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    const appt = await Appointment.create({
      doctor: doctorid,
      patient: req.user._id,
      appointmentDate,
      appointmentTime,
      symptoms: symptoms || "",
      status: "pending",
    });

    res.json({ appointment: appt });
  } catch (error) {
    console.error("BOOK APPOINTMENT ERROR:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// GET APPOINTMENTS (ROLE BASED)
router.get("/", auth, async (req, res) => {
  try {
    let filter = {};

    // PATIENT → show their appointments
    if (req.user.role === "patient") {
      filter.patient = req.user._id;
    }

    // DOCTOR → show appointments assigned to the doctor
    if (req.user.role === "doctor") {
      // find doctor record linked to user
      const doctor = await Doctor.findOne({ user: req.user._id });

      if (!doctor) {
        return res.status(404).json({ message: "Doctor profile not found" });
      }

      filter.doctor = doctor._id;
    }


    // UPDATE APPOINTMENT STATUS
router.put('/:id/status', auth, async (req, res) => {
  try {
    const apptId = req.params.id;
    const { status } = req.body;

    if (!status) {
      return res.status(400).json({ message: 'Status is required' });
    }

    // allowed statuses - edit if your app uses different values
    const allowed = ['pending', 'confirmed', 'completed', 'cancelled'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ message: 'Invalid status value' });
    }

    // find appointment
    const appt = await Appointment.findById(apptId);
    if (!appt) return res.status(404).json({ message: 'Appointment not found' });

    // permission checks
    const userRole = req.user?.role;
    const userId = req.user?._id?.toString();

    if (userRole === 'superadmin') {
      // allowed
    } else if (userRole === 'doctor') {
      // ensure this doctor owns the appointment
      // we assume Doctor model links to User via `user` field
      const doctorRecord = await Doctor.findOne({ user: req.user._id });
      if (!doctorRecord || doctorRecord._id.toString() !== appt.doctor?.toString()) {
        return res.status(403).json({ message: 'Forbidden: not assigned doctor' });
      }
    } else if (userRole === 'patient') {
      // allow patient to cancel their own appointment only
      if (appt.patient?.toString() !== userId) {
        return res.status(403).json({ message: 'Forbidden: not your appointment' });
      }
      if (status !== 'cancelled') {
        return res.status(403).json({ message: 'Patients may only cancel appointments' });
      }
    } else {
      return res.status(403).json({ message: 'Forbidden' });
    }

    // update and return populated appointment
    appt.status = status;
    await appt.save();

    const updated = await Appointment.findById(apptId)
      .populate('doctor')
      .populate('patient');

    res.json({ appointment: updated });
  } catch (err) {
    console.error('UPDATE APPOINTMENT ERROR:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

    // SUPER ADMIN → show all appointments
    if (req.user.role === "superadmin") {
      filter = {}; // no filter
    }

    const appointments = await Appointment.find(filter)
      .populate("doctor")
      .populate("patient");

    res.json({ appointments });
  } catch (err) {
    console.error("GET APPOINTMENTS ERROR:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

module.exports = router;
