// // // backend/routes/patients.js
// const express = require('express');
// const Patient = require('../models/Patient');
// const Appointment = require('../models/Appointment');

// // auth & role middleware - ensure these files exist
// const auth = require('../middleware/auth');
// const { requireRole } = require('../middleware/roles');

// let encryptHealthPassport;
// try {
//   ({ encryptHealthPassport } = require('../utils/encryption'));
// } catch (e) {
//   encryptHealthPassport = null;
//   console.warn('encryption util not found or failed to load:', e.message);
// }

// const router = express.Router();

// // GET profile
// router.get('/profile', auth, requireRole('patient'), async (req, res) => {
//   try {
//     if (!req.user || !req.user._id) return res.status(401).json({ message: 'Unauthorized' });

//     const patient = await Patient.findOne({ user: req.user._id });
//     if (!patient) return res.status(404).json({ message: 'Patient profile not found' });

//     return res.json(patient);
//   } catch (err) {
//     console.error('GET /patients/profile error (full):', err);
//     return res.status(500).json({ message: 'Server error', error: err.message });
//   }
// });

// // PUT profile
// router.put('/profile', auth, requireRole('patient'), async (req, res) => {
//   try {
//     if (!req.user || !req.user._id) {
//       console.warn('PUT /patients/profile called without req.user');
//       return res.status(401).json({ message: 'Unauthorized' });
//     }

//     const { smartHealthPassport, preferredMedicalSystem } = req.body || {};

//     if (smartHealthPassport && typeof smartHealthPassport !== 'object') {
//       return res.status(400).json({ message: 'smartHealthPassport must be an object' });
//     }
//     if (preferredMedicalSystem && !['allopathy', 'ayurveda'].includes(preferredMedicalSystem)) {
//       return res.status(400).json({ message: 'preferredMedicalSystem must be allopathy or ayurveda' });
//     }

//     let patient = await Patient.findOne({ user: req.user._id });
//     if (!patient) {
//       patient = new Patient({ user: req.user._id });
//     }

//     if (smartHealthPassport) {
//       if (encryptHealthPassport && typeof encryptHealthPassport === 'function') {
//         try {
//           const encrypted = await encryptHealthPassport(smartHealthPassport);
//           patient.smartHealthPassport = { ...encrypted, encrypted: true };
//         } catch (encErr) {
//           console.error('encryptHealthPassport failed:', encErr);
//           patient.smartHealthPassport = { ...smartHealthPassport, encrypted: false, encryptionError: encErr.message };
//         }
//       } else {
//         patient.smartHealthPassport = { ...smartHealthPassport, encrypted: false };
//       }
//     }

//     if (preferredMedicalSystem) {
//       patient.preferredMedicalSystem = preferredMedicalSystem;
//     }

//     const saved = await patient.save();
//     return res.json(saved);
//   } catch (error) {
//     console.error('PUT /patients/profile error (full):', error);
//     return res.status(500).json({ message: 'Server error', error: error.message, stack: error.stack });
//   }
// });

// // history and health-passport routes (keep as before but ensure auth applied where needed)
// router.get('/:id/history', auth, async (req, res) => {
//   try {
//     if (!req.user) return res.status(401).json({ message: 'Unauthorized' });

//     const patient = await Patient.findOne({ user: req.params.id });
//     if (!patient) return res.status(404).json({ message: 'Patient not found' });

//     if (req.user.role === 'patient' && req.params.id !== req.user._id.toString()) {
//       return res.status(403).json({ message: 'Access denied' });
//     }

//     if (req.user.role === 'doctor') {
//       const hasAppointments = await Appointment.findOne({ patient: req.params.id, doctor: { $exists: true } });
//       if (!hasAppointments) return res.status(403).json({ message: 'Access denied. No appointments with this patient.' });
//     }

//     return res.json({ medicalHistory: patient.medicalHistory, smartHealthPassport: patient.smartHealthPassport });
//   } catch (err) {
//     console.error('GET /patients/:id/history error:', err);
//     return res.status(500).json({ message: 'Server error', error: err.message });
//   }
// });

// router.get('/:id/health-passport', auth, async (req, res) => {
//   try {
//     if (!req.user) return res.status(401).json({ message: 'Unauthorized' });

//     const patient = await Patient.findOne({ user: req.params.id });
//     if (!patient) return res.status(404).json({ message: 'Patient not found' });

//     if (req.user.role === 'doctor') {
//       const hasAppointments = await Appointment.findOne({ patient: req.params.id, doctor: { $exists: true } });
//       if (!hasAppointments && !req.query.sos) return res.status(403).json({ message: 'OTP consent required' });
//     }

//     return res.json({ smartHealthPassport: patient.smartHealthPassport });
//   } catch (err) {
//     console.error('GET /patients/:id/health-passport error:', err);
//     return res.status(500).json({ message: 'Server error', error: err.message });
//   }
// });

// module.exports = router;





// backend/routes/patients.js
const express = require('express');
const Patient = require('../models/Patient');
const Appointment = require('../models/Appointment');

// auth & role middleware - ensure these files exist
const auth = require('../middleware/auth');
const { requireRole } = require('../middleware/roles');

let encryptHealthPassport;
try {
  ({ encryptHealthPassport } = require('../utils/encryption'));
} catch (e) {
  encryptHealthPassport = null;
  console.warn('encryption util not found or failed to load:', e.message);
}

const router = express.Router();

// GET profile
router.get('/profile', auth, requireRole('patient'), async (req, res) => {
  try {
    if (!req.user || !req.user._id) return res.status(401).json({ message: 'Unauthorized' });

    const patient = await Patient.findOne({ user: req.user._id });
    if (!patient) return res.status(404).json({ message: 'Patient profile not found' });

    return res.json(patient);
  } catch (err) {
    console.error('GET /patients/profile error (full):', err);
    return res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// PUT profile
router.put('/profile', auth, requireRole('patient'), async (req, res) => {
  try {
    if (!req.user || !req.user._id) {
      console.warn('PUT /patients/profile called without req.user');
      return res.status(401).json({ message: 'Unauthorized' });
    }

    const { smartHealthPassport, preferredMedicalSystem } = req.body || {};

    if (smartHealthPassport && typeof smartHealthPassport !== 'object') {
      return res.status(400).json({ message: 'smartHealthPassport must be an object' });
    }
    if (preferredMedicalSystem && !['allopathy', 'ayurveda'].includes(preferredMedicalSystem)) {
      return res.status(400).json({ message: 'preferredMedicalSystem must be allopathy or ayurveda' });
    }

    let patient = await Patient.findOne({ user: req.user._id });
    if (!patient) {
      patient = new Patient({ user: req.user._id });
    }

    if (smartHealthPassport) {
      if (encryptHealthPassport && typeof encryptHealthPassport === 'function') {
        try {
          const encrypted = await encryptHealthPassport(smartHealthPassport);
          patient.smartHealthPassport = { ...encrypted, encrypted: true };
        } catch (encErr) {
          console.error('encryptHealthPassport failed:', encErr);
          patient.smartHealthPassport = { ...smartHealthPassport, encrypted: false, encryptionError: encErr.message };
        }
      } else {
        patient.smartHealthPassport = { ...smartHealthPassport, encrypted: false };
      }
    }

    if (preferredMedicalSystem) {
      patient.preferredMedicalSystem = preferredMedicalSystem;
    }

    const saved = await patient.save();
    return res.json(saved);
  } catch (error) {
    console.error('PUT /patients/profile error (full):', error);
    return res.status(500).json({ message: 'Server error', error: error.message, stack: error.stack });
  }
});

// history and health-passport routes (keep as before but ensure auth applied where needed)
router.get('/:id/history', auth, async (req, res) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthorized' });

    const patient = await Patient.findOne({ user: req.params.id });
    if (!patient) return res.status(404).json({ message: 'Patient not found' });

    if (req.user.role === 'patient' && req.params.id !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    if (req.user.role === 'doctor') {
      const hasAppointments = await Appointment.findOne({ patient: req.params.id, doctor: { $exists: true } });
      if (!hasAppointments) return res.status(403).json({ message: 'Access denied. No appointments with this patient.' });
    }

    return res.json({ medicalHistory: patient.medicalHistory, smartHealthPassport: patient.smartHealthPassport });
  } catch (err) {
    console.error('GET /patients/:id/history error:', err);
    return res.status(500).json({ message: 'Server error', error: err.message });
  }
});

router.get('/:id/health-passport', auth, async (req, res) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthorized' });

    const patient = await Patient.findOne({ user: req.params.id });
    if (!patient) return res.status(404).json({ message: 'Patient not found' });

    if (req.user.role === 'doctor') {
      const hasAppointments = await Appointment.findOne({ patient: req.params.id, doctor: { $exists: true } });
      if (!hasAppointments && !req.query.sos) return res.status(403).json({ message: 'OTP consent required' });
    }

    return res.json({ smartHealthPassport: patient.smartHealthPassport });
  } catch (err) {
    console.error('GET /patients/:id/health-passport error:', err);
    return res.status(500).json({ message: 'Server error', error: err.message });
  }
});

module.exports = router;
