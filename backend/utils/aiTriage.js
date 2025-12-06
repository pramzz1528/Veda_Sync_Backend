// AI Symptom Triage Engine
// This is a simplified version. In production, integrate with OpenAI, Google Cloud AI, or custom ML model

const symptomMapping = {
  // English symptoms
  'headache': { allopathy: 'Neurology', ayurveda: 'Shirodhara / Kayachikitsa' },
  'fever': { allopathy: 'General Medicine', ayurveda: 'Jwara Chikitsa' },
  'cough': { allopathy: 'Pulmonology', ayurveda: 'Kasa Chikitsa' },
  'stomach pain': { allopathy: 'Gastroenterology', ayurveda: 'Grahani Chikitsa' },
  'back pain': { allopathy: 'Orthopedics', ayurveda: 'Kati Shula Chikitsa' },
  
  // Malayalam symptoms
  'thalavedana': { allopathy: 'Neurology', ayurveda: 'Shirodhara / Kayachikitsa' },
  'jwaram': { allopathy: 'General Medicine', ayurveda: 'Jwara Chikitsa' },
  'kasam': { allopathy: 'Pulmonology', ayurveda: 'Kasa Chikitsa' },
  'vayarvedana': { allopathy: 'Gastroenterology', ayurveda: 'Grahani Chikitsa' },
  'munnuvedana': { allopathy: 'Orthopedics', ayurveda: 'Kati Shula Chikitsa' },
  
  // Manglish variations
  'head pain': { allopathy: 'Neurology', ayurveda: 'Shirodhara / Kayachikitsa' },
  'thala pain': { allopathy: 'Neurology', ayurveda: 'Shirodhara / Kayachikitsa' },
};

function normalizeSymptom(symptom) {
  return symptom.toLowerCase().trim();
}

function analyzeSymptom(symptom, medicalSystem = 'allopathy') {
  const normalized = normalizeSymptom(symptom);
  
  // Check direct mapping
  if (symptomMapping[normalized]) {
    const recommendation = symptomMapping[normalized][medicalSystem];
    return {
      condition: recommendation,
      department: recommendation,
      confidence: 0.85,
      medicalSystem
    };
  }

  // Simple keyword matching
  const keywords = {
    'head': { allopathy: 'Neurology', ayurveda: 'Shirodhara / Kayachikitsa' },
    'fever': { allopathy: 'General Medicine', ayurveda: 'Jwara Chikitsa' },
    'cough': { allopathy: 'Pulmonology', ayurveda: 'Kasa Chikitsa' },
    'stomach': { allopathy: 'Gastroenterology', ayurveda: 'Grahani Chikitsa' },
    'back': { allopathy: 'Orthopedics', ayurveda: 'Kati Shula Chikitsa' },
  };

  for (const [keyword, departments] of Object.entries(keywords)) {
    if (normalized.includes(keyword)) {
      return {
        condition: departments[medicalSystem],
        department: departments[medicalSystem],
        confidence: 0.70,
        medicalSystem
      };
    }
  }

  // Default fallback
  return {
    condition: medicalSystem === 'allopathy' ? 'General Medicine' : 'Kayachikitsa',
    department: medicalSystem === 'allopathy' ? 'General Medicine' : 'Kayachikitsa',
    confidence: 0.50,
    medicalSystem,
    note: 'Low confidence. Please consult a doctor directly.'
  };
}

module.exports = {
  analyzeSymptom
};

