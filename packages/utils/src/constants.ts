// ============================================
// Constants
// ============================================

export const APP_NAME = 'S.S Pet Clinic';
export const APP_TAGLINE = 'Your Pet\'s Health, Our Priority';
export const CLINIC_LOCATION = 'Madurai, Tamil Nadu';

// Limits
export const AI_CONSULTATION_MESSAGE_LIMIT = 10;
export const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
export const MAX_VIDEO_SIZE = 100 * 1024 * 1024;
export const DEFAULT_PAGE_SIZE = 20;

// Pet Categories
export const PET_CATEGORIES = [
  { id: 'dog', label: 'Dog', icon: '🐕' },
  { id: 'cat', label: 'Cat', icon: '🐈' },
  { id: 'bird', label: 'Bird', icon: '🐦' },
  { id: 'rabbit', label: 'Rabbit', icon: '🐰' },
  { id: 'hamster', label: 'Hamster', icon: '🐹' },
  { id: 'fish', label: 'Fish', icon: '🐠' },
  { id: 'reptile', label: 'Reptile', icon: '🦎' },
  { id: 'other', label: 'Other', icon: '🐾' },
] as const;

// Dog Breeds (India)
export const DOG_BREEDS = [
  'Labrador Retriever', 'German Shepherd', 'Golden Retriever', 'Pomeranian',
  'Beagle', 'Rottweiler', 'Pug', 'Boxer', 'Doberman', 'Great Dane',
  'Dalmatian', 'Shih Tzu', 'Indian Pariah', 'Rajapalayam', 'Mixed Breed',
] as const;

// Cat Breeds
export const CAT_BREEDS = [
  'Persian', 'Siamese', 'Maine Coon', 'British Shorthair',
  'Bengal', 'Himalayan', 'Indian Domestic', 'Mixed Breed',
] as const;

// Risk Levels
export const RISK_LEVELS = {
  low: { color: 'green', label: 'Healthy' },
  mild: { color: 'yellow', label: 'Minor Concern' },
  moderate: { color: 'orange', label: 'Needs Attention' },
  high: { color: 'red', label: 'Urgent' },
  critical: { color: 'red', label: 'Emergency' },
} as const;

// User Tags
export const USER_TAGS = {
  guest: { label: 'Guest', color: 'gray' },
  online: { label: 'Online Client', color: 'blue' },
  regular: { label: 'Regular Client', color: 'green' },
} as const;

// Order Status
export const ORDER_STATUS = {
  pending_payment: { label: 'Pending Payment', color: 'yellow' },
  confirmed: { label: 'Confirmed', color: 'blue' },
  processing: { label: 'Processing', color: 'blue' },
  dispatched: { label: 'Dispatched', color: 'purple' },
  delivered: { label: 'Delivered', color: 'green' },
  cancelled: { label: 'Cancelled', color: 'gray' },
} as const;
