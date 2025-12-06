// routes/doctors.js
const express = require('express');
const { body, validationResult } = require('express-validator');
const Doctor = require('../models/Doctor');
const User = require('../models/User');
const Hospital = require('../models/Hospital');
const  auth  = require('../middleware/auth');
const { requireRole } = require('../middleware/roles');


const router = express.Router();

/**
 * Helper: approximate conversion utilities for bbox search by doctor's lat/lng.
 */
function deg2rad(deg){ return deg * (Math.PI/180); }
function kmToDegLat(km){ return km / 110.574; } // approx degrees per km latitude
function kmToDegLng(km, lat){ return km / (111.320 * Math.cos(deg2rad(lat))); }

/**
 * Robust patient search:
 * - Preferred: If latitude & longitude provided => find hospitals near point, then doctors in those verified hospitals.
 * - Fallback: If no coords provided => do a text search on specialization/department (case-insensitive) and return available doctors.
 *
 * Query params:
 *  - latitude, longitude (optional)
 *  - radius (km) optional (default 5)
 *  - medicalSystem (optional)
 *  - specialization (optional text)
 *
 * Requires auth as patient.
 */
router.get('/search', auth, requireRole('patient'), async (req, res) => {
  try {
    const { latitude, longitude, medicalSystem, specialization } = req.query;
    let radiusKm = Number(req.query.radius || 5);
    if (Number.isNaN(radiusKm) || radiusKm <= 0) radiusKm = 5;

    // If coords are supplied -> perform geo-based hospital lookup (existing flow)
    if (latitude && longitude) {
      const lat = parseFloat(latitude), lon = parseFloat(longitude);
      if (Number.isNaN(lat) || Number.isNaN(lon)) return res.status(400).json({ message: 'Invalid coords' });

      const query = { isAvailable: true };
      if (medicalSystem) query.medicalSystem = medicalSystem.toLowerCase();
      if (specialization) query.$or = [
        { specialization: { $regex: specialization, $options: 'i' } },
        { department: { $regex: specialization, $options: 'i' } }
      ];

      // Find verified hospitals near the point (requires Hospital.location GeoJSON + 2dsphere index)
      const meters = Math.round(radiusKm * 1000);
      const hospitals = await Hospital.find({
        location: {
          $near: {
            $geometry: { type: 'Point', coordinates: [lon, lat] },
            $maxDistance: meters
          }
        },
        isVerified: true
      }).select('_id');

      if (!hospitals || hospitals.length === 0) return res.json([]); // no nearby hospitals

      query.tenant_id = { $in: hospitals.map(h => h._id) };

      const doctors = await Doctor.find(query)
        .populate('user', 'profile email')
        .populate('tenant_id', 'name')
        .limit(50);

      return res.json(doctors);
    }

    // FALLBACK: no coords provided -> perform text search / filters
    const fallbackQuery = { isAvailable: true };
    if (medicalSystem) fallbackQuery.medicalSystem = medicalSystem.toLowerCase();
    if (specialization) fallbackQuery.$or = [
      { specialization: { $regex: specialization, $options: 'i' } },
      { department: { $regex: specialization, $options: 'i' } }
    ];

    // Optionally only include doctors whose tenant hospital is verified.
    // First get verified hospital ids to filter by, to avoid returning doctors from unverified hospitals.
    const verifiedHospitals = await Hospital.find({ isVerified: true }).select('_id');
    if (verifiedHospitals && verifiedHospitals.length) {
      fallbackQuery.tenant_id = { $in: verifiedHospitals.map(h => h._id) };
    }

    const doctors = await Doctor.find(fallbackQuery)
      .populate('user', 'profile email')
      .populate('tenant_id', 'name')
      .limit(100);

    return res.json(doctors);
  } catch (err) {
    console.error('Search doctors error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

/**
 * GET /api/doctors/near?lat=..&lng=..&radius=meters
 * Patient-only route which searches doctor documents by their numeric latitude/longitude fields (simple bbox).
 * Requires doctors to have numeric latitude & longitude fields populated.
 */
router.get('/near', auth, requireRole('patient'), async (req, res) => {
  try {
    const lat = parseFloat(req.query.lat ?? req.query.latitude);
    const lng = parseFloat(req.query.lng ?? req.query.longitude);
    const radiusMeters = parseFloat(req.query.radius) || 5000;

    if (!isFinite(lat) || !isFinite(lng)) {
      return res.status(400).json({ error: 'lat and lng required' });
    }

    const radiusKm = radiusMeters / 1000;
    const latDelta = kmToDegLat(radiusKm);
    const lngDelta = kmToDegLng(radiusKm, lat);

    const north = lat + latDelta;
    const south = lat - latDelta;
    const east = lng + lngDelta;
    const west = lng - lngDelta;

    // Find doctors whose numeric latitude/longitude are inside bounding box
    const doctors = await Doctor.find({
      latitude: { $gte: south, $lte: north },
      longitude: { $gte: west, $lte: east },
      isAvailable: true
    }).populate('user', 'profile email').populate('tenant_id', 'name').limit(200);

    return res.json({ count: doctors.length, doctors });
  } catch (err) {
    console.error('GET /doctors/near error', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get doctors for hospital_admin
router.get('/', auth,  requireRole('hospital_admin', 'super_admin', 'patient'), async (req, res) => {
  try {
    // if (!req.tenant_id) return res.status(400).json({ message: 'Missing tenant' });
    // const docs = await Doctor.find({ tenant_id: req.tenant_id }).populate('user', 'profile email').populate('tenant_id', 'name');
    const docs = await Doctor.find().populate('user', 'profile email name').populate('tenant_id', 'name');
    res.json(docs);
  } catch (err) {
    console.error('Get doctors error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// Create doctor (hospital_admin)
router.post('/', auth,  
//   [
//   body('userId').isMongoId(),
//   body('specialization').notEmpty(),
//   body('department').notEmpty(),
//   body('medicalSystem').isIn(['allopathy','ayurveda'])
// ], 
async (req, res) => {
  try {
    // const errors = validationResult(req); if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    // if (!req.tenant_id) return res.status(400).json({ message: 'Missing tenant' });

    const { userId,email, specialization, specializationMalayalam, department, departmentMalayalam, medicalSystem, qualification, experience, consultationFee, schedule, isEmergencyDoctor, latitude, longitude, address, city, state } = req.body;

    const user = await User.findOne({email:email});
    console.log(user,'USER IN DOCTOR CREATION');
    if (!user) return res.status(400).json({ message: 'Invalid user' });

    const existing = await Doctor.findOne({ user: userId, tenant_id: req.tenant_id });
    if (existing) return res.status(400).json({ message: 'Doctor already exists' });

    const doctor = new Doctor({
      user: user?._id, tenant_id: req.tenant_id, specialization, specializationMalayalam, department, departmentMalayalam,
      medicalSystem, qualification: Array.isArray(qualification) ? qualification : (qualification ? [qualification] : []),
      experience: Number(experience) || 0, consultationFee: Number(consultationFee) || 0, schedule: schedule || {}, isEmergencyDoctor: !!isEmergencyDoctor, isAvailable: true,
      // optional simple location fields
      latitude: latitude !== undefined ? Number(latitude) : undefined,
      longitude: longitude !== undefined ? Number(longitude) : undefined,
      address: address || undefined,
      city: city || undefined,
      state: state || undefined
    });

    await doctor.save();
    await doctor.populate('user', 'profile email'); await doctor.populate('tenant_id', 'name');

    res.status(201).json(doctor);
  } catch (err) {
    console.error('Create doctor error:', err);
    res.status(500).json({ message: 'Failed to create doctor', error: err.message });
  }
});

// Update doctor by id
// PUT /api/doctors/:id
router.put('/:id', auth,  async (req, res) => {
  try {
    const docId = req.params.id;
    const doctor = await Doctor.findById(docId);
    if (!doctor) return res.status(404).json({ message: 'Doctor not found' });

    // Authorization:
    // - doctor: may update own record
    // - hospital_admin: may update doctors that belong to their tenant (req.tenant_id)
    // - super_admin: may update any doctor (and change tenant_id)
    const role = req.user?.role;
    if (role === 'doctor') {
      if (!doctor.user || doctor.user.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: 'Access denied' });
      }
    } else if (role === 'hospital_admin') {
      if (!req.tenant_id || doctor.tenant_id?.toString() !== req.tenant_id.toString()) {
        return res.status(403).json({ message: 'Access denied' });
      }
    } else if (role !== 'super_admin') {
      // any other roles are disallowed
      return res.status(403).json({ message: 'Access denied' });
    }

    // Allowed fields to patch on Doctor document
    const up = req.body || {};
    const allowed = [
      'specialization', 'specializationMalayalam',
      'department', 'departmentMalayalam',
      'medicalSystem', 'qualification', 'experience',
      'consultationFee', 'schedule', 'isEmergencyDoctor',
      'latitude', 'longitude', 'address', 'city', 'state',
      'isAvailable', 'tenant_id'
    ];

    // If tenant_id is present and user is not super_admin -> reject (only super_admin can reassign)
    if (up.tenant_id && role !== 'super_admin') {
      return res.status(403).json({ message: 'Only super_admin can change tenant assignment' });
    }

    // Apply updates safely
    allowed.forEach((k) => {
      if (Object.prototype.hasOwnProperty.call(up, k) && up[k] !== undefined) {
        // handle numeric conversions
        if (k === 'experience' || k === 'consultationFee') {
          doctor[k] = Number(up[k]) || 0;
        } else if (k === 'qualification') {
          doctor[k] = Array.isArray(up[k]) ? up[k] : (up[k] ? [up[k]] : []);
        } else if (k === 'latitude' || k === 'longitude') {
          const n = up[k] === '' ? undefined : Number(up[k]);
          doctor[k] = Number.isFinite(n) ? n : undefined;
        } else {
          doctor[k] = up[k];
        }
      }
    });

    // If the request contains a nested `user.profile` object, update the User.profile as well
    if (up.user && typeof up.user === 'object' && up.user.profile && doctor.user) {
      try {
        const profileUpdates = up.user.profile;
        // Only update allowed profile fields
        const profileAllowed = ['name', 'phone', 'address', 'city', 'state'];
        const profilePatch = {};
        profileAllowed.forEach(f => {
          if (Object.prototype.hasOwnProperty.call(profileUpdates, f)) profilePatch[`profile.${f}`] = profileUpdates[f];
        });
        if (Object.keys(profilePatch).length > 0) {
          await User.findByIdAndUpdate(doctor.user, { $set: profilePatch }, { new: true });
        }
      } catch (userErr) {
        // non-fatal: log and continue updating doctor
        console.error('Failed to update linked user profile:', userErr);
      }
    }

    await doctor.save();

    // Return populated doctor doc
    await doctor.populate('user', 'profile email');
    await doctor.populate('tenant_id', 'name');

    return res.json(doctor);
  } catch (err) {
    console.error('Update doctor error:', err);
    return res.status(500).json({ message: 'Failed to update doctor', error: err.message });
  }
});

// Update schedule
router.put('/:id/schedule', auth,  async (req, res) => {
  try {
    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) return res.status(404).json({ message: 'Doctor not found' });

    if (req.user.role === 'doctor' && doctor.user.toString() !== req.user._id.toString()) return res.status(403).json({ message: 'Access denied' });
    if (req.user.role === 'hospital_admin' && req.tenant_id && doctor.tenant_id.toString() !== req.tenant_id.toString()) return res.status(403).json({ message: 'Access denied' });

    doctor.schedule = req.body.schedule || doctor.schedule;
    await doctor.save();
    res.json(doctor);
  } catch (err) {
    console.error('Update schedule error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// Get doctor by id
// Get doctors (hospital_admin -> their tenant; superadmin -> all doctors)
router.get('/', auth,  async (req, res) => {
  try {
    // If hospital_admin: attachTenant should fill req.tenant_id, return docs for that tenant
    if (req.user && req.user.role === 'hospital_admin') {
      if (!req.tenant_id) return res.status(400).json({ message: 'Missing tenant' });
      const docs = await Doctor.find({ tenant_id: req.tenant_id })
        .populate('user', 'profile email')
        .populate('tenant_id', 'name');
      return res.json(docs);
    }

    // If superadmin (or other privileged role) -> return all doctors (with optional query filters)
    if (req.user && req.user.role === 'superadmin') {
      // optional: add query filters (tenant, medicalSystem, specialization)
      const q = {};
      if (req.query.tenant_id) q.tenant_id = req.query.tenant_id;
      if (req.query.medicalSystem) q.medicalSystem = req.query.medicalSystem;
      // limit for safety
      const docs = await Doctor.find(q)
        .populate('user', 'profile email')
        .populate('tenant_id', 'name')
        .limit(1000);
      return res.json(docs);
    }

    // By default, for other roles disallow
    return res.status(403).json({ message: 'Access denied' });
  } catch (err) {
    console.error('Get doctors error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});
// DELETE /api/doctors/:id
router.delete('/:id',auth,requireRole('super_admin','hospital_admin'), auth, async (req, res) => {
  try {
    const docId = req.params.id;
    const doctor = await Doctor.findById(docId);
    if (!doctor) return res.status(404).json({ message: 'Doctor not found' });

    const role = req.user?.role;
    const userId = req.user?._id?.toString();

    // Authorization rules
    // if (role === 'doctor') {
    //   // doctor may delete only their own record
    //   if (!doctor.user || doctor.user.toString() !== userId) {
    //     return res.status(403).json({ message: 'Access denied' });
    //   }
    // } 
    // else if (role === 'hospital_admin') {
    //   // hospital_admin may delete only within their tenant
    //   if (!req.tenant_id || doctor.tenant_id?.toString() !== req.tenant_id.toString()) {
    //     return res.status(403).json({ message: 'Access denied' });
    //   }
    // } 
    
    // else if (role !== 'super_admin') {
    //   return res.status(403).json({ message: 'Access denied' });
    // }

    // Safety: check existing appointments
    // const Appointment = require('../models/Appointment'); // require locally to avoid top-level cycles
    // const appts = await Appointment.find({ doctor: doctor._id }).limit(1);

    // const force = req.query.force === 'true' || req.query.force === '1';

    // if (appts.length > 0 && !force) {
    //   return res.status(400).json({ message: 'Doctor has existing appointments. Use ?force=true (super_admin only) to delete and remove appointments.' });
    // }

    // if (appts.length > 0 && force && role === 'super_admin') {
    //   // remove doctor reference from appointments OR delete appointments — choose one.
    //   // Here we remove the doctor reference (set null) and set status to 'cancelled'
    //   await Appointment.updateMany(
    //     { doctor: doctor._id },
    //     { $set: { doctor: null, status: 'cancelled' } }
    //   );
    // }

    // physically remove doctor document
    await Doctor.findByIdAndDelete(docId);

    // (optional) also remove or update linked user — uncomment if desired
    // if (doctor.user) await User.findByIdAndDelete(doctor.user);

    res.json({ message: 'Doctor deleted', doctor: { _id: docId } });
  } catch (err) {
    console.error('Delete doctor error:', err);
    res.status(500).json({ message: 'Failed to delete doctor', error: err.message });
  }
});

module.exports = router;
