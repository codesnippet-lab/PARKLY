import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash'),
  fullName: text('full_name').notNull().default('PARKLY Member'),
  phone: text('phone').default(''),
  photoUrl: text('photo_url').default(''),
  role: text('role').notNull().default('seeker'), // 'seeker' | 'owner' | 'admin'
  activeMode: text('active_mode').notNull().default('seeker'), // 'seeker' | 'owner'
  status: text('status').notNull().default('active'), // 'active' | 'suspended'
  referralCode: text('referral_code').notNull().unique(),
  referredBy: text('referred_by').default(''),
  referralCredits: integer('referral_credits').notNull().default(100),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const vehicles = pgTable('vehicles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  vehicleType: text('vehicle_type').notNull().default('car'), // 'car' | 'suv' | 'bike' | 'ev'
  makeModel: text('make_model').notNull(),
  plateNumber: text('plate_number').notNull(),
  color: text('color').default('Silver'),
  isDefault: boolean('is_default').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const parkingListings = pgTable('parking_listings', {
  id: serial('id').primaryKey(),
  ownerId: integer('owner_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  address: text('address').notNull(),
  city: text('city').notNull(),
  neighborhood: text('neighborhood').notNull(),
  latitude: doublePrecision('latitude').notNull(),
  longitude: doublePrecision('longitude').notNull(),
  parkingType: text('parking_type').notNull().default('driveway'), // 'driveway' | 'basement' | 'garage' | 'commercial' | 'society'
  vehicleCompatibility: jsonb('vehicle_compatibility').$type<string[]>().notNull().default(['car', 'suv', 'bike']),
  isCovered: boolean('is_covered').notNull().default(true),
  hasEvCharging: boolean('has_ev_charging').notNull().default(false),
  hasCctv: boolean('has_cctv').notNull().default(true),
  hasSecurityGuard: boolean('has_security_guard').notNull().default(false),
  is24x7: boolean('is_24x7').notNull().default(true),
  instantBook: boolean('instant_book').notNull().default(true),
  dimensions: text('dimensions').notNull().default('18 ft × 9 ft (2.7m × 5.5m)'),
  entryInstructions: text('entry_instructions').notNull(),
  cancellationPolicy: text('cancellation_policy').notNull().default('Free cancellation up to 2 hours before arrival'),
  hourlyPrice: integer('hourly_price').notNull(),
  dailyPrice: integer('daily_price').notNull(),
  monthlyPrice: integer('monthly_price').notNull(),
  photos: jsonb('photos').$type<string[]>().notNull().default([]),
  availabilityDays: jsonb('availability_days').$type<string[]>().notNull().default(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']),
  openTime: text('open_time').notNull().default('00:00'),
  closeTime: text('close_time').notNull().default('23:59'),
  status: text('status').notNull().default('approved'), // 'approved' | 'pending' | 'paused' | 'rejected'
  ratingAvg: doublePrecision('rating_avg').notNull().default(4.8),
  reviewCount: integer('review_count').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const bookings = pgTable('bookings', {
  id: serial('id').primaryKey(),
  bookingCode: text('booking_code').notNull().unique(),
  listingId: integer('listing_id')
    .references(() => parkingListings.id, { onDelete: 'cascade' })
    .notNull(),
  driverId: integer('driver_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  vehicleId: integer('vehicle_id').references(() => vehicles.id, { onDelete: 'set null' }),
  vehiclePlate: text('vehicle_plate').notNull(),
  vehicleModel: text('vehicle_model').notNull(),
  vehicleType: text('vehicle_type').notNull().default('car'),
  bookingType: text('booking_type').notNull().default('hourly'), // 'hourly' | 'daily' | 'monthly' | 'recurring'
  startTime: timestamp('start_time').notNull(),
  endTime: timestamp('end_time').notNull(),
  durationHours: integer('duration_hours').notNull(),
  baseAmount: integer('base_amount').notNull(),
  platformFee: integer('platform_fee').notNull(),
  taxAmount: integer('tax_amount').notNull(),
  discountAmount: integer('discount_amount').notNull().default(0),
  totalAmount: integer('total_amount').notNull(),
  ownerEarnings: integer('owner_earnings').notNull(),
  commissionRate: integer('commission_rate').notNull(),
  status: text('status').notNull().default('confirmed'), // 'pending_owner' | 'confirmed' | 'checked_in' | 'completed' | 'cancelled' | 'rejected'
  paymentStatus: text('payment_status').notNull().default('verified'), // 'verified' | 'refunded' | 'pending'
  paymentMethod: text('payment_method').notNull().default('Simulated UPI'),
  qrVerifiedAt: timestamp('qr_verified_at'),
  recurringPattern: text('recurring_pattern').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const transactions = pgTable('transactions', {
  id: serial('id').primaryKey(),
  bookingId: integer('booking_id')
    .references(() => bookings.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  type: text('type').notNull(), // 'payment' | 'payout' | 'refund' | 'commission'
  amount: integer('amount').notNull(),
  currency: text('currency').notNull().default('INR'),
  referenceCode: text('reference_code').notNull(),
  status: text('status').notNull().default('settled'),
  notes: text('notes').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const reviews = pgTable('reviews', {
  id: serial('id').primaryKey(),
  listingId: integer('listing_id')
    .references(() => parkingListings.id, { onDelete: 'cascade' })
    .notNull(),
  bookingId: integer('booking_id')
    .references(() => bookings.id, { onDelete: 'cascade' })
    .notNull(),
  authorId: integer('author_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  rating: integer('rating').notNull(),
  comment: text('comment').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const favorites = pgTable('favorites', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  listingId: integer('listing_id')
    .references(() => parkingListings.id, { onDelete: 'cascade' })
    .notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const messages = pgTable('messages', {
  id: serial('id').primaryKey(),
  bookingId: integer('booking_id').references(() => bookings.id, { onDelete: 'set null' }),
  listingId: integer('listing_id')
    .references(() => parkingListings.id, { onDelete: 'cascade' })
    .notNull(),
  senderId: integer('sender_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  receiverId: integer('receiver_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  content: text('content').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  body: text('body').notNull(),
  type: text('type').notNull().default('booking'),
  isRead: boolean('is_read').notNull().default(false),
  linkView: text('link_view').default('bookings'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const disputes = pgTable('disputes', {
  id: serial('id').primaryKey(),
  bookingId: integer('booking_id')
    .references(() => bookings.id, { onDelete: 'cascade' })
    .notNull(),
  reporterId: integer('reporter_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  reason: text('reason').notNull(),
  description: text('description').notNull(),
  status: text('status').notNull().default('open'), // 'open' | 'investigating' | 'resolved' | 'refunded'
  resolutionNotes: text('resolution_notes').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const platformSettings = pgTable('platform_settings', {
  id: serial('id').primaryKey(),
  commissionPercent: integer('commission_percent').notNull().default(15),
  taxPercent: integer('tax_percent').notNull().default(18),
  referralBonusInr: integer('referral_bonus_inr').notNull().default(100),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  vehicles: many(vehicles),
  listings: many(parkingListings),
  bookings: many(bookings),
  favorites: many(favorites),
  notifications: many(notifications),
}));

export const listingsRelations = relations(parkingListings, ({ one, many }) => ({
  owner: one(users, { fields: [parkingListings.ownerId], references: [users.id] }),
  bookings: many(bookings),
  reviews: many(reviews),
}));

export const bookingsRelations = relations(bookings, ({ one, many }) => ({
  listing: one(parkingListings, { fields: [bookings.listingId], references: [parkingListings.id] }),
  driver: one(users, { fields: [bookings.driverId], references: [users.id] }),
  transactions: many(transactions),
  reviews: many(reviews),
}));
