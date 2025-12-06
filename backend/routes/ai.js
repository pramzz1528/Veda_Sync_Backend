const express = require('express');
const { body, validationResult } = require('express-validator');
const {   } = require('../middleware/auth');
const { analyzeSymptom } = require('../utils/aiTriage');
const Doctor = require('../models/Doctor');

const router = express.Router();

// @route   POST /api/ai/triage
// @desc    AI symptom triage (multi-language support)
// @access  Private (Patient)
router.post('/triage',   [
  body('symptom').notEmpty(),
  body('medicalSystem').isIn(['allopathy', 'ayurveda']).optional()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { symptom, medicalSystem = 'allopathy', latitude, longitude } = req.body;

    // Analyze symptom
    const analysis = analyzeSymptom(symptom, medicalSystem);

    // Check confidence score
    if (analysis.confidence < 0.80) {
      return res.json({
        ...analysis,
        warning: 'Low confidence score. Please consult a doctor directly.',
        fallback: true,
        departments: medicalSystem === 'allopathy' 
          ? ['General Medicine', 'Emergency'] 
          : ['Kayachikitsa', 'General Consultation']
      });
    }

    // Find matching doctors if location provided
    let doctors = [];
    if (latitude && longitude) {
      const query = {
        medicalSystem: analysis.medicalSystem,
        isAvailable: true,
        $or: [
          { specialization: { $regex: analysis.department, $options: 'i' } },
          { department: { $regex: analysis.department, $options: 'i' } }
        ]
      };

      // Get hospitals within 5km
      const Hospital = require('../models/Hospital');
      const hospitals = await Hospital.find({
        location: {
          $near: {
            $geometry: {
              type: 'Point',
              coordinates: [parseFloat(longitude), parseFloat(latitude)]
            },
            $maxDistance: 5000
          }
        },
        isVerified: true
      }).select('_id');

      const hospitalIds = hospitals.map(h => h._id);
      query.tenant_id = { $in: hospitalIds };

      doctors = await Doctor.find(query)
        .populate('user', 'profile email')
        .populate('tenant_id', 'name nameMalayalam address')
        .limit(10);
    }

    res.json({
      ...analysis,
      doctors,
      disclaimer: 'AI suggestions are for information only. Please consult a qualified doctor for proper diagnosis.'
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;

