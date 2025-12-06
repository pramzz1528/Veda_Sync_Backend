const crypto = require('crypto');

const algorithm = 'aes-256-gcm';
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || crypto.randomBytes(32).toString('hex');

// Ensure encryption key is 32 bytes
function getEncryptionKey() {
  if (ENCRYPTION_KEY.length === 64) {
    return Buffer.from(ENCRYPTION_KEY, 'hex');
  }
  return crypto.scryptSync(ENCRYPTION_KEY, 'salt', 32);
}

// Encrypt Smart Health Passport data
function encryptData(text) {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(algorithm, key, iv);

  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag();

  return {
    encrypted,
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex')
  };
}

// Decrypt Smart Health Passport data
function decryptData(encryptedData) {
  const key = getEncryptionKey();
  const iv = Buffer.from(encryptedData.iv, 'hex');
  const authTag = Buffer.from(encryptedData.authTag, 'hex');

  const decipher = crypto.createDecipheriv(algorithm, key, iv);
  decipher.setAuthTag(authTag);

  let decrypted = decipher.update(encryptedData.encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');

  return decrypted;
}

// Encrypt Smart Health Passport object
function encryptHealthPassport(passport) {
  const jsonString = JSON.stringify(passport);
  return encryptData(jsonString);
}

// Decrypt Smart Health Passport object
function decryptHealthPassport(encryptedPassport) {
  const jsonString = decryptData(encryptedPassport);
  return JSON.parse(jsonString);
}

module.exports = {
  encryptHealthPassport,
  decryptHealthPassport,
  encryptData,
  decryptData
};

