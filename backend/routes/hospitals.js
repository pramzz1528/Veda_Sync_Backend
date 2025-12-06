// routes/hospitals.js
const express = require('express');
const router = express.Router();
const Hospital = require('../models/Hospital'); // adjust path if needed
const mongoose = require('mongoose');

/**
 * Helper: robustly extract a numeric value from various possible inputs:
 * - number (12.34)
 * - numeric string ("12.34")
 * - object with .value ("{ value: '12.34' }")
 * - undefined/null => returns NaN
 */
function extractNumber(raw) {
  if (raw === undefined || raw === null) return NaN;
  // If object with .value (e.g. from some form libraries)
  if (typeof raw === 'object' && raw !== null && 'value' in raw) {
    raw = raw.value;
  }
  // If array, pick first element
  if (Array.isArray(raw)) raw = raw[0];
  // Convert to Number
  const num = Number(raw);
  return Number.isFinite(num) ? num : NaN;
}

/**
 * Validate lat and lng numeric ranges
 */
function validateLatLng(lat, lng) {
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) return { ok: false, message: 'Invalid latitude' };
  if (!Number.isFinite(lng) || lng < -180 || lng > 180) return { ok: false, message: 'Invalid longitude' };
  return { ok: true };
}

/**
 * GET /api/hospitals
 * - optional query params:
 *    ?lat=..&lng=..&radius=meters  -> returns hospitals near the point (requires location index)
 *    pagination: ?page=1&limit=20
 */
router.get('/', async (req, res) => {
  try {
    const { page = 1, limit = 50 } = req.query;

    // Attempt to extract possible lat/lng from query or body (defensive)
    const lat = extractNumber(req.query.lat ?? req.body?.lat);
    const lng = extractNumber(req.query.lng ?? req.body?.lng);
    const radiusMeters = extractNumber(req.query.radius ?? req.body?.radius) || 5000; // default 5km

    // If both lat and lng are valid, perform geo query (if location exists)
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      // validate ranges
      const check = validateLatLng(lat, lng);
      if (!check.ok) return res.status(400).json({ error: check.message });

      // Use aggregate or find with $near if you used location index
      const hospitals = await Hospital.find({
        location: {
          $near: {
            $geometry: { type: 'Point', coordinates: [lng, lat] },
            $maxDistance: radiusMeters
          }
        }
      })
        .skip((page - 1) * limit)
        .limit(Number(limit));

      return res.json({ count: hospitals.length, hospitals });
    }

    // Otherwise return paginated list
    const hospitals = await Hospital.find()
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .sort({ createdAt: -1 });

    const total = await Hospital.countDocuments();
    return res.json({ total, count: hospitals.length, hospitals });
  } catch (err) {
    console.error('GET /hospitals err:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

/**
 * GET /api/hospitals/:id
 */
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ error: 'Invalid id' });

    const hospital = await Hospital.findById(id);
    if (!hospital) return res.status(404).json({ error: 'Hospital not found' });
    return res.json(hospital);
  } catch (err) {
    console.error('GET /hospitals/:id err:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

/**
 * POST /api/hospitals
 * Create hospital. Accepts latitude/longitude either as numbers, numeric-strings, or objects with .value
 * Example body:
 * {
 *   "name":"Example",
 *   "address":"..",
 *   "latitude":"11.25",
 *   "longitude":"75.78"
 * }
 */
router.post('/', async (req, res) => {
  try {
    const {
      name,
      address,
      city,
      state,
      phone,
      email
    } = req.body;

    if (!name) return res.status(400).json({ error: 'Hospital name is required' });

    const lat = extractNumber(req.body.latitude ?? req.body.lat);
    const lng = extractNumber(req.body.longitude ?? req.body.lng);

    let hospitalData = { name, address, city, state, phone, email };

    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      const check = validateLatLng(lat, lng);
      if (!check.ok) return res.status(400).json({ error: check.message });

      // store both separate numeric fields and GeoJSON location
      hospitalData.latitude = lat;
      hospitalData.longitude = lng;
      hospitalData.location = { type: 'Point', coordinates: [lng, lat] }; // GeoJSON uses [lng, lat]
    }

    const hospital = new Hospital(hospitalData);
    await hospital.save();
    return res.status(201).json({ message: 'Hospital created', hospital });
  } catch (err) {
    console.error('POST /hospitals err:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});
/**
 * PUT /api/hospitals/:id/verify
 * Marks a hospital as verified
 */
router.put('/:id/verify', async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id))
      return res.status(400).json({ error: 'Invalid hospital ID' });

    const hospital = await Hospital.findById(id);
    if (!hospital)
      return res.status(404).json({ error: 'Hospital not found' });

    // update verification field
    hospital.isVerified = true;
    await hospital.save();

    return res.json({
      message: 'Hospital verified successfully',
      hospital
    });

  } catch (err) {
    console.error('VERIFY HOSPITAL ERROR:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

/**
 * PUT /api/hospitals/:id
 * Update hospital. Accepts same lat/lng formats.
 */
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ error: 'Invalid id' });

    const update = {};
    const allowed = ['name', 'address', 'city', 'state', 'phone', 'email'];
    for (const key of allowed) {
      if (req.body[key] !== undefined) update[key] = req.body[key];
    }

    const lat = extractNumber(req.body.latitude ?? req.body.lat);
    const lng = extractNumber(req.body.longitude ?? req.body.lng);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      const check = validateLatLng(lat, lng);
      if (!check.ok) return res.status(400).json({ error: check.message });

      update.latitude = lat;
      update.longitude = lng;
      update.location = { type: 'Point', coordinates: [lng, lat] };
    }

    const hospital = await Hospital.findByIdAndUpdate(id, update, { new: true, runValidators: true });
    if (!hospital) return res.status(404).json({ error: 'Hospital not found' });
    return res.json({ message: 'Hospital updated', hospital });
  } catch (err) {
    console.error('PUT /hospitals/:id err:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

/**
 * DELETE /api/hospitals/:id
 */
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ error: 'Invalid id' });

    const hospital = await Hospital.findByIdAndDelete(id);
    if (!hospital) return res.status(404).json({ error: 'Hospital not found' });
    return res.json({ message: 'Hospital deleted', hospital });
  } catch (err) {
    console.error('DELETE /hospitals/:id err:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
