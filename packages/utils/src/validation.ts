// ============================================
// Validation Utilities
// ============================================

// Validate Indian phone number
export const isValidPhone = (phone: string): boolean => {
  const cleaned = phone.replace(/\D/g, '');
  if (cleaned.length === 10) {
    return /^[6-9]\d{9}$/.test(cleaned);
  }
  if (cleaned.length === 12 && cleaned.startsWith('91')) {
    return /^91[6-9]\d{9}$/.test(cleaned);
  }
  return false;
};

// Validate email
export const isValidEmail = (email: string): boolean => {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
};

// Validate PIN code (Indian)
export const isValidPincode = (pincode: string): boolean => {
  return /^[1-9][0-9]{5}$/.test(pincode);
};

// Validate OTP
export const isValidOtp = (otp: string): boolean => {
  return /^\d{6}$/.test(otp);
};

// Validate name
export const isValidName = (name: string): boolean => {
  return /^[a-zA-Z\s]{2,50}$/.test(name.trim());
};

// Validate pet name
export const isValidPetName = (name: string): boolean => {
  return /^[a-zA-Z0-9\s]{1,30}$/.test(name.trim());
};

// Validate image file
export const isValidImageFile = (file: File): { valid: boolean; error?: string } => {
  const maxSize = 10 * 1024 * 1024;
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  
  if (!allowedTypes.includes(file.type)) {
    return { valid: false, error: 'Invalid file type' };
  }
  if (file.size > maxSize) {
    return { valid: false, error: 'File too large (max 10MB)' };
  }
  return { valid: true };
};

// Sanitize input
export const sanitizeInput = (input: string): string => {
  return input
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .trim();
};
