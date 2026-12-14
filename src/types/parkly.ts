export type AppView = 'landing' | 'find' | 'bookings' | 'owner' | 'admin' | 'account';

export interface ParklyUser {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  phone: string;
  photoUrl: string;
  role: 'seeker' | 'owner' | 'admin' | string;
  activeMode: 'seeker' | 'owner' | string;
  status: 'active' | 'suspended' | string;
  referralCode: string;
  referralCredits: number;
}

export interface Vehicle {
  id: number;
  userId: number;
  vehicleType: string;
  makeModel: string;
  plateNumber: string;
  color: string;
  isDefault: boolean;
}

export interface ParkingListing {
  id: number;
  ownerId: number;
  ownerName?: string;
  ownerPhoto?: string;
  title: string;
  description: string;
  address: string;
  city: string;
  neighborhood: string;
  latitude: number;
  longitude: number;
  parkingType: string;
  vehicleCompatibility: string[];
  isCovered: boolean;
  hasEvCharging: boolean;
  hasCctv: boolean;
  hasSecurityGuard: boolean;
  is24x7: boolean;
  instantBook: boolean;
  dimensions: string;
  entryInstructions: string;
  cancellationPolicy: string;
  hourlyPrice: number;
  dailyPrice: number;
  monthlyPrice: number;
  photos: string[];
  availabilityDays: string[];
  openTime: string;
  closeTime: string;
  status: string;
  ratingAvg: number;
  reviewCount: number;
  distanceKm?: number;
}

export interface BookingRecord {
  id: number;
  bookingCode: string;
  listingId: number;
  driverId: number;
  vehicleId: number | null;
  vehiclePlate: string;
  vehicleModel: string;
  vehicleType: string;
  bookingType: string;
  startTime: string;
  endTime: string;
  durationHours: number;
  baseAmount: number;
  platformFee: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  ownerEarnings: number;
  commissionRate: number;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  qrVerifiedAt?: string | null;
  recurringPattern?: string;
  listingTitle?: string;
  listingAddress?: string;
  listingNeighborhood?: string;
  listingCity?: string;
  listingPhoto?: string;
  entryInstructions?: string;
  latitude?: number;
  longitude?: number;
  ownerId?: number;
  ownerName?: string;
  ownerPhone?: string;
  driverName?: string;
  driverPhone?: string;
}

export interface PlatformConfig {
  commissionPercent: number;
  taxPercent: number;
  referralBonusInr: number;
}

export interface ReviewItem {
  id: number;
  rating: number;
  comment: string;
  createdAt: string;
  authorName: string;
  listingTitle?: string;
}

export interface NotificationItem {
  id: number;
  title: string;
  body: string;
  type: string;
  isRead: boolean;
  linkView: string;
  createdAt: string;
}

export interface SearchFilters {
  query: string;
  city: string;
  date: string;
  arrivalTime: string;
  durationHours: number;
  vehicleType: 'all' | 'car' | 'suv' | 'bike' | 'ev';
  maxPrice: number;
  maxDistanceKm: number;
  coveredOnly: boolean;
  evOnly: boolean;
  securityOnly: boolean;
  is24x7Only: boolean;
  instantBookOnly: boolean;
}
