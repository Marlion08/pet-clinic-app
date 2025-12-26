// ============================================
// Helper Utilities
// ============================================

// Generate unique ID
export const generateId = (): string => {
  return `${Date.now().toString(36)}-${Math.random().toString(36).substr(2, 9)}`;
};

// Sleep/delay
export const sleep = (ms: number): Promise<void> => {
  return new Promise(resolve => setTimeout(resolve, ms));
};

// Debounce
export const debounce = <T extends (...args: unknown[]) => unknown>(
  func: T,
  wait: number
): ((...args: Parameters<T>) => void) => {
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  return (...args: Parameters<T>) => {
    if (timeoutId) clearTimeout(timeoutId);
    timeoutId = setTimeout(() => func(...args), wait);
  };
};

// Deep clone
export const deepClone = <T>(obj: T): T => {
  return JSON.parse(JSON.stringify(obj));
};

// Calculate age in months
export const calculateAgeInMonths = (dob: Date): number => {
  const now = new Date();
  const months = (now.getFullYear() - dob.getFullYear()) * 12;
  return months - dob.getMonth() + now.getMonth();
};

// Get risk color ring
export const getRiskColorRing = (riskLevel: string): 'green' | 'yellow' | 'orange' | 'red' => {
  switch (riskLevel) {
    case 'low': return 'green';
    case 'mild': return 'yellow';
    case 'moderate': return 'orange';
    case 'high':
    case 'critical': return 'red';
    default: return 'green';
  }
};

// Get initials from name
export const getInitials = (name: string): string => {
  return name
    .split(' ')
    .map(part => part.charAt(0))
    .join('')
    .toUpperCase()
    .slice(0, 2);
};

// File to base64
export const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(',')[1];
      resolve(base64 || '');
    };
    reader.onerror = reject;
  });
};

// Parse device info
export const parseDeviceInfo = (userAgent: string) => {
  const ua = userAgent.toLowerCase();
  return {
    platform: ua.includes('mobile') ? 'mobile' : 'desktop',
    browser: ua.includes('chrome') ? 'Chrome' : ua.includes('safari') ? 'Safari' : 'Other',
    os: ua.includes('android') ? 'Android' : ua.includes('iphone') ? 'iOS' : 'Other',
  };
};
