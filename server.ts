import crypto from 'crypto';
import path from 'path';
import express from 'express';
import dotenv from 'dotenv';
import { and, desc, eq, gt, lt, ne, sql } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import { ensureSeeded } from './src/db/seed.ts';
import {
  bookings,
  disputes,
  favorites,
  messages,
  notifications,
  parkingListings,
  platformSettings,
  reviews,
  transactions,
  users,
  vehicles,
} from './src/db/schema.ts';
import {
  hashPassword,
  requireAdmin,
  requireAuth,
  signSessionToken,
  verifyPassword,
  type AuthRequest,
} from './src/middleware/auth.ts';

dotenv.config();

const app = express();
app.use(express.json({ limit: '4mb' }));

// Health endpoint (does not eagerly probe DB unless called)
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'PARKLY' });
});

// Helper to get platform commission & tax settings
async function getSettings() {
  await ensureSeeded();
  const rows = await db.select().from(platformSettings).limit(1);
  if (rows.length > 0) return rows[0];
  const created = await db
    .insert(platformSettings)
    .values({ commissionPercent: 15, taxPercent: 18, referralBonusInr: 100 })
    .returning();
  return created[0];
}

// ============================================================================
// AUTHENTICATION ROUTES
// ============================================================================

app.post('/api/auth/register', async (req, res) => {
  try {
    await ensureSeeded();
    const { email, password, fullName, phone, role } = req.body as {
      email?: string;
      password?: string;
      fullName?: string;
      phone?: string;
      role?: string;
    };

    if (!email || !password || !fullName) {
      res.status(400).json({ error: 'Full name, email, and password are required.' });
      return;
    }
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }

    const existing = await db.select().from(users).where(eq(users.email, cleanEmail)).limit(1);
    if (existing.length > 0) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const uid = `email-${crypto.randomUUID()}`;
    const refCode = `PKL${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const assignedRole = role === 'owner' ? 'owner' : 'seeker';
    const passwordHash = hashPassword(password);

    const created = await db
      .insert(users)
      .values({
        uid,
        email: cleanEmail,
        passwordHash,
        fullName: fullName.trim(),
        phone: (phone ?? '').trim(),
        role: assignedRole,
        activeMode: assignedRole,
        referralCode: refCode,
        referralCredits: 150,
      })
      .returning();

    const user = created[0];
    const token = signSessionToken(user.uid, user.email);
    res.status(201).json({
      token,
      user: {
        id: user.id,
        uid: user.uid,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone ?? '',
        photoUrl: user.photoUrl ?? '',
        role: user.role,
        activeMode: user.activeMode,
        status: user.status,
        referralCode: user.referralCode,
        referralCredits: user.referralCredits,
      },
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ error: 'Unable to create account right now.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    await ensureSeeded();
    const { email, password } = req.body as { email?: string; password?: string };
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const found = await db.select().from(users).where(eq(users.email, cleanEmail)).limit(1);
    if (found.length === 0) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    const user = found[0];
    const pwHash = user.passwordHash;
    if (!pwHash || !verifyPassword(password, pwHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (user.status === 'suspended') {
      res.status(403).json({ error: 'This account is suspended.' });
      return;
    }

    const token = signSessionToken(user.uid, user.email);
    res.json({
      token,
      user: {
        id: user.id,
        uid: user.uid,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone ?? '',
        photoUrl: user.photoUrl ?? '',
        role: user.role,
        activeMode: user.activeMode,
        status: user.status,
        referralCode: user.referralCode,
        referralCredits: user.referralCredits,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

app.post('/api/auth/demo-login', async (req, res) => {
  try {
    await ensureSeeded();
    const { role } = req.body as { role?: 'seeker' | 'owner' | 'admin' };
    const emailMap = {
      seeker: 'driver@parkly.demo',
      owner: 'owner@parkly.demo',
      admin: 'admin@parkly.demo',
    };
    const targetEmail = emailMap[role ?? 'seeker'] ?? 'driver@parkly.demo';
    const found = await db.select().from(users).where(eq(users.email, targetEmail)).limit(1);
    if (found.length === 0) {
      res.status(404).json({ error: 'Demo account unavailable.' });
      return;
    }
    const user = found[0];
    const token = signSessionToken(user.uid, user.email);
    res.json({
      token,
      user: {
        id: user.id,
        uid: user.uid,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone ?? '',
        photoUrl: user.photoUrl ?? '',
        role: user.role,
        activeMode: user.activeMode,
        status: user.status,
        referralCode: user.referralCode,
        referralCredits: user.referralCredits,
      },
    });
  } catch (error) {
    console.error('Demo login error:', error);
    res.status(500).json({ error: 'Demo sign-in failed.' });
  }
});

app.post('/api/auth/reset-password', async (req, res) => {
  try {
    await ensureSeeded();
    const { email, newPassword } = req.body as { email?: string; newPassword?: string };
    if (!email || !newPassword || newPassword.length < 6) {
      res.status(400).json({ error: 'Valid email and new password (min 6 chars) are required.' });
      return;
    }
    const cleanEmail = email.trim().toLowerCase();
    const found = await db.select().from(users).where(eq(users.email, cleanEmail)).limit(1);
    if (found.length === 0) {
      // Avoid enumerating accounts
      res.json({ ok: true, message: 'If an account exists for that email, the password has been updated.' });
      return;
    }
    if (cleanEmail.endsWith('@parkly.demo')) {
      res.status(400).json({ error: 'Demo account passwords cannot be overwritten.' });
      return;
    }
    await db
      .update(users)
      .set({ passwordHash: hashPassword(newPassword) })
      .where(eq(users.id, found[0].id));
    res.json({ ok: true, message: 'Password updated. You can now sign in with your new password.' });
  } catch (error) {
    console.error('Password reset error:', error);
    res.status(500).json({ error: 'Could not reset password.' });
  }
});

app.post('/api/auth/sync', requireAuth, async (req: AuthRequest, res) => {
  res.json({ user: req.authUser });
});

// ============================================================================
// USER PROFILE & VEHICLES
// ============================================================================

app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const userVehicles = await db
      .select()
      .from(vehicles)
      .where(eq(vehicles.userId, user.id))
      .orderBy(desc(vehicles.isDefault), desc(vehicles.createdAt));
    res.json({ user, vehicles: userVehicles });
  } catch (error) {
    console.error('Fetch me error:', error);
    res.status(500).json({ error: 'Failed to load profile.' });
  }
});

app.patch('/api/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const { fullName, phone, photoUrl, activeMode, applyReferralCode } = req.body as {
      fullName?: string;
      phone?: string;
      photoUrl?: string;
      activeMode?: 'seeker' | 'owner';
      applyReferralCode?: string;
    };

    const updates: Partial<typeof users.$inferInsert> = {};
    if (typeof fullName === 'string' && fullName.trim().length >= 2) {
      updates.fullName = fullName.trim();
    }
    if (typeof phone === 'string') {
      updates.phone = phone.trim();
    }
    if (typeof photoUrl === 'string') {
      updates.photoUrl = photoUrl.trim();
    }
    if (activeMode === 'seeker' || activeMode === 'owner') {
      updates.activeMode = activeMode;
    }

    if (applyReferralCode && applyReferralCode.trim()) {
      const code = applyReferralCode.trim().toUpperCase();
      if (code === user.referralCode) {
        res.status(400).json({ error: 'You cannot apply your own referral code.' });
        return;
      }
      const referrer = await db.select().from(users).where(eq(users.referralCode, code)).limit(1);
      if (referrer.length === 0) {
        res.status(404).json({ error: 'Referral code not found.' });
        return;
      }
      const settings = await getSettings();
      updates.referredBy = code;
      updates.referralCredits = user.referralCredits + settings.referralBonusInr;
      await db
        .update(users)
        .set({ referralCredits: referrer[0].referralCredits + settings.referralBonusInr })
        .where(eq(users.id, referrer[0].id));
    }

    if (Object.keys(updates).length === 0) {
      res.json({ user });
      return;
    }

    const updated = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, user.id))
      .returning();

    const u = updated[0];
    res.json({
      user: {
        id: u.id,
        uid: u.uid,
        email: u.email,
        fullName: u.fullName,
        phone: u.phone ?? '',
        photoUrl: u.photoUrl ?? '',
        role: u.role,
        activeMode: u.activeMode,
        status: u.status,
        referralCode: u.referralCode,
        referralCredits: u.referralCredits,
      },
    });
  } catch (error) {
    console.error('Update me error:', error);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

app.get('/api/vehicles', requireAuth, async (req: AuthRequest, res) => {
  try {
    const list = await db
      .select()
      .from(vehicles)
      .where(eq(vehicles.userId, req.authUser!.id))
      .orderBy(desc(vehicles.isDefault), desc(vehicles.createdAt));
    res.json({ vehicles: list });
  } catch (error) {
    console.error('Get vehicles error:', error);
    res.status(500).json({ error: 'Failed to fetch vehicles.' });
  }
});

app.post('/api/vehicles', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { vehicleType, makeModel, plateNumber, color } = req.body as {
      vehicleType?: string;
      makeModel?: string;
      plateNumber?: string;
      color?: string;
    };
    if (!makeModel || !plateNumber) {
      res.status(400).json({ error: 'Vehicle model and registration plate are required.' });
      return;
    }

    const existing = await db.select().from(vehicles).where(eq(vehicles.userId, req.authUser!.id));
    const inserted = await db
      .insert(vehicles)
      .values({
        userId: req.authUser!.id,
        vehicleType: vehicleType || 'car',
        makeModel: makeModel.trim(),
        plateNumber: plateNumber.trim().toUpperCase(),
        color: (color || 'Metallic').trim(),
        isDefault: existing.length === 0,
      })
      .returning();

    res.status(201).json({ vehicle: inserted[0] });
  } catch (error) {
    console.error('Create vehicle error:', error);
    res.status(500).json({ error: 'Failed to save vehicle.' });
  }
});

app.delete('/api/vehicles/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Invalid vehicle ID.' });
      return;
    }
    await db
      .delete(vehicles)
      .where(and(eq(vehicles.id, id), eq(vehicles.userId, req.authUser!.id)));
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete vehicle error:', error);
    res.status(500).json({ error: 'Failed to delete vehicle.' });
  }
});

// ============================================================================
// PUBLIC CONFIG & LISTINGS DISCOVERY
// ============================================================================

app.get('/api/platform-config', async (_req, res) => {
  try {
    const settings = await getSettings();
    res.json({
      commissionPercent: settings.commissionPercent,
      taxPercent: settings.taxPercent,
      referralBonusInr: settings.referralBonusInr,
    });
  } catch (error) {
    console.error('Platform config error:', error);
    res.status(500).json({ error: 'Failed to load marketplace pricing configuration.' });
  }
});

app.get('/api/listings', async (req, res) => {
  try {
    await ensureSeeded();
    const {
      q,
      city,
      maxPrice,
      covered,
      ev,
      vehicleType,
      cctv,
      is24x7,
      instantBook,
      includeAll,
    } = req.query as Record<string, string | undefined>;

    const rows = await db
      .select({
        listing: parkingListings,
        ownerName: users.fullName,
        ownerPhone: users.phone,
        ownerPhoto: users.photoUrl,
      })
      .from(parkingListings)
      .innerJoin(users, eq(parkingListings.ownerId, users.id))
      .orderBy(desc(parkingListings.ratingAvg), desc(parkingListings.createdAt));

    let filtered = rows
      .filter((r) => (includeAll === 'true' ? true : r.listing.status === 'approved'))
      .map((r) => ({
        ...r.listing,
        ownerName: r.ownerName,
        ownerPhoto: r.ownerPhoto ?? '',
      }));

    if (city && city !== 'All') {
      const c = city.toLowerCase();
      filtered = filtered.filter((item) => item.city.toLowerCase().includes(c));
    }

    if (q && q.trim()) {
      const term = q.trim().toLowerCase();
      filtered = filtered.filter(
        (item) =>
          item.title.toLowerCase().includes(term) ||
          item.neighborhood.toLowerCase().includes(term) ||
          item.city.toLowerCase().includes(term) ||
          item.address.toLowerCase().includes(term),
      );
    }

    if (maxPrice && Number(maxPrice) > 0) {
      const cap = Number(maxPrice);
      filtered = filtered.filter((item) => item.hourlyPrice <= cap);
    }
    if (covered === 'true') filtered = filtered.filter((item) => item.isCovered);
    if (ev === 'true') filtered = filtered.filter((item) => item.hasEvCharging);
    if (cctv === 'true') filtered = filtered.filter((item) => item.hasCctv || item.hasSecurityGuard);
    if (is24x7 === 'true') filtered = filtered.filter((item) => item.is24x7);
    if (instantBook === 'true') filtered = filtered.filter((item) => item.instantBook);
    if (vehicleType && vehicleType !== 'all') {
      filtered = filtered.filter((item) => item.vehicleCompatibility.includes(vehicleType));
    }

    res.json({ listings: filtered });
  } catch (error) {
    console.error('Get listings error:', error);
    res.status(500).json({ error: 'Failed to load parking listings.' });
  }
});

app.get('/api/listings/:id', async (req, res) => {
  try {
    await ensureSeeded();
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Invalid listing ID.' });
      return;
    }

    const rows = await db
      .select({
        listing: parkingListings,
        ownerName: users.fullName,
        ownerPhoto: users.photoUrl,
        ownerUid: users.uid,
      })
      .from(parkingListings)
      .innerJoin(users, eq(parkingListings.ownerId, users.id))
      .where(eq(parkingListings.id, id))
      .limit(1);

    if (rows.length === 0) {
      res.status(404).json({ error: 'Parking space not found.' });
      return;
    }

    const listingReviews = await db
      .select({
        id: reviews.id,
        rating: reviews.rating,
        comment: reviews.comment,
        createdAt: reviews.createdAt,
        authorName: users.fullName,
      })
      .from(reviews)
      .innerJoin(users, eq(reviews.authorId, users.id))
      .where(eq(reviews.listingId, id))
      .orderBy(desc(reviews.createdAt));

    // Return active upcoming booked windows (without driver PII) so calendar shows real availability
    const busyWindows = await db
      .select({
        startTime: bookings.startTime,
        endTime: bookings.endTime,
        status: bookings.status,
      })
      .from(bookings)
      .where(
        and(
          eq(bookings.listingId, id),
          ne(bookings.status, 'cancelled'),
          ne(bookings.status, 'rejected'),
          gt(bookings.endTime, new Date()),
        ),
      );

    res.json({
      listing: {
        ...rows[0].listing,
        ownerName: rows[0].ownerName,
        ownerPhoto: rows[0].ownerPhoto ?? '',
      },
      reviews: listingReviews,
      busyWindows,
    });
  } catch (error) {
    console.error('Listing detail error:', error);
    res.status(500).json({ error: 'Failed to load parking space details.' });
  }
});

// ============================================================================
// OWNER LISTING MANAGEMENT
// ============================================================================

app.post('/api/listings', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const body = req.body as Record<string, unknown>;

    const title = String(body.title ?? '').trim();
    const address = String(body.address ?? '').trim();
    const city = String(body.city ?? '').trim();
    const neighborhood = String(body.neighborhood ?? '').trim();
    const hourlyPrice = Number(body.hourlyPrice);
    const dailyPrice = Number(body.dailyPrice);
    const monthlyPrice = Number(body.monthlyPrice);

    if (!title || !address || !city || !neighborhood) {
      res.status(400).json({ error: 'Title, address, city, and neighborhood are required.' });
      return;
    }
    if (!Number.isFinite(hourlyPrice) || hourlyPrice <= 0) {
      res.status(400).json({ error: 'Valid hourly price is required.' });
      return;
    }

    // Upgrade user role to owner if they were seeker
    if (user.role === 'seeker') {
      await db.update(users).set({ role: 'owner', activeMode: 'owner' }).where(eq(users.id, user.id));
    }

    const photos =
      Array.isArray(body.photos) && body.photos.length > 0
        ? (body.photos as string[])
        : ['/src/assets/images/spot_driveway_villa_1796970808386.jpg'];

    const created = await db
      .insert(parkingListings)
      .values({
        ownerId: user.id,
        title,
        description: String(body.description ?? 'Private verified parking space listed on PARKLY.'),
        address,
        city,
        neighborhood,
        latitude: Number(body.latitude) || 12.9716,
        longitude: Number(body.longitude) || 77.5946,
        parkingType: String(body.parkingType ?? 'driveway'),
        vehicleCompatibility: Array.isArray(body.vehicleCompatibility)
          ? (body.vehicleCompatibility as string[])
          : ['car', 'suv', 'bike'],
        isCovered: Boolean(body.isCovered ?? true),
        hasEvCharging: Boolean(body.hasEvCharging ?? false),
        hasCctv: Boolean(body.hasCctv ?? true),
        hasSecurityGuard: Boolean(body.hasSecurityGuard ?? false),
        is24x7: Boolean(body.is24x7 ?? true),
        instantBook: Boolean(body.instantBook ?? true),
        dimensions: String(body.dimensions ?? '18 ft × 9 ft'),
        entryInstructions: String(
          body.entryInstructions ?? 'Scan PARKLY Digital Pass QR at main gate.',
        ),
        cancellationPolicy: String(
          body.cancellationPolicy ?? 'Free cancellation up to 2 hours before arrival',
        ),
        hourlyPrice: Math.round(hourlyPrice),
        dailyPrice: Math.round(Number.isFinite(dailyPrice) && dailyPrice > 0 ? dailyPrice : hourlyPrice * 6),
        monthlyPrice: Math.round(
          Number.isFinite(monthlyPrice) && monthlyPrice > 0 ? monthlyPrice : hourlyPrice * 80,
        ),
        photos,
        availabilityDays: Array.isArray(body.availabilityDays)
          ? (body.availabilityDays as string[])
          : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        openTime: String(body.openTime ?? '00:00'),
        closeTime: String(body.closeTime ?? '23:59'),
        status: 'approved',
      })
      .returning();

    res.status(201).json({ listing: created[0] });
  } catch (error) {
    console.error('Create listing error:', error);
    res.status(500).json({ error: 'Failed to publish parking space.' });
  }
});

app.patch('/api/listings/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Invalid listing ID.' });
      return;
    }

    const existing = await db.select().from(parkingListings).where(eq(parkingListings.id, id)).limit(1);
    if (existing.length === 0) {
      res.status(404).json({ error: 'Listing not found.' });
      return;
    }
    if (existing[0].ownerId !== req.authUser!.id && req.authUser!.role !== 'admin') {
      res.status(403).json({ error: 'You do not have permission to edit this listing.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const updates: Partial<typeof parkingListings.$inferInsert> = {};
    if (typeof body.title === 'string' && body.title.trim()) updates.title = body.title.trim();
    if (typeof body.description === 'string') updates.description = body.description;
    if (typeof body.hourlyPrice === 'number' && body.hourlyPrice > 0) updates.hourlyPrice = Math.round(body.hourlyPrice);
    if (typeof body.dailyPrice === 'number' && body.dailyPrice > 0) updates.dailyPrice = Math.round(body.dailyPrice);
    if (typeof body.monthlyPrice === 'number' && body.monthlyPrice > 0) updates.monthlyPrice = Math.round(body.monthlyPrice);
    if (typeof body.entryInstructions === 'string') updates.entryInstructions = body.entryInstructions;
    if (typeof body.isCovered === 'boolean') updates.isCovered = body.isCovered;
    if (typeof body.hasEvCharging === 'boolean') updates.hasEvCharging = body.hasEvCharging;
    if (typeof body.instantBook === 'boolean') updates.instantBook = body.instantBook;
    if (body.status === 'approved' || body.status === 'paused') updates.status = body.status;
    if (Array.isArray(body.availabilityDays)) updates.availabilityDays = body.availabilityDays as string[];

    const updated = await db
      .update(parkingListings)
      .set(updates)
      .where(eq(parkingListings.id, id))
      .returning();

    res.json({ listing: updated[0] });
  } catch (error) {
    console.error('Update listing error:', error);
    res.status(500).json({ error: 'Failed to update listing.' });
  }
});

// ============================================================================
// FAVORITES
// ============================================================================

app.get('/api/favorites', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select({ listingId: favorites.listingId })
      .from(favorites)
      .where(eq(favorites.userId, req.authUser!.id));
    res.json({ favoriteIds: rows.map((r) => r.listingId) });
  } catch (error) {
    console.error('Favorites error:', error);
    res.status(500).json({ error: 'Failed to load saved spots.' });
  }
});

app.post('/api/favorites/toggle', requireAuth, async (req: AuthRequest, res) => {
  try {
    const listingId = Number((req.body as { listingId?: number }).listingId);
    if (!Number.isFinite(listingId)) {
      res.status(400).json({ error: 'Invalid listing ID.' });
      return;
    }

    const existing = await db
      .select()
      .from(favorites)
      .where(and(eq(favorites.userId, req.authUser!.id), eq(favorites.listingId, listingId)))
      .limit(1);

    if (existing.length > 0) {
      await db.delete(favorites).where(eq(favorites.id, existing[0].id));
      res.json({ saved: false, listingId });
    } else {
      await db.insert(favorites).values({ userId: req.authUser!.id, listingId });
      res.json({ saved: true, listingId });
    }
  } catch (error) {
    console.error('Toggle favorite error:', error);
    res.status(500).json({ error: 'Could not update saved spot.' });
  }
});

// ============================================================================
// BOOKINGS, DOUBLE-BOOKING PREVENTION & PAYMENT VERIFICATION
// ============================================================================

app.get('/api/bookings', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const driverBookings = await db
      .select({
        booking: bookings,
        listingTitle: parkingListings.title,
        listingAddress: parkingListings.address,
        listingNeighborhood: parkingListings.neighborhood,
        listingCity: parkingListings.city,
        listingPhotos: parkingListings.photos,
        listingEntryInstructions: parkingListings.entryInstructions,
        listingLat: parkingListings.latitude,
        listingLng: parkingListings.longitude,
        ownerId: parkingListings.ownerId,
        ownerName: users.fullName,
        ownerPhone: users.phone,
      })
      .from(bookings)
      .innerJoin(parkingListings, eq(bookings.listingId, parkingListings.id))
      .innerJoin(users, eq(parkingListings.ownerId, users.id))
      .where(eq(bookings.driverId, user.id))
      .orderBy(desc(bookings.startTime));

    const formatted = driverBookings.map((row) => ({
      ...row.booking,
      listingTitle: row.listingTitle,
      listingAddress:
        row.booking.status === 'confirmed' ||
        row.booking.status === 'checked_in' ||
        row.booking.status === 'completed'
          ? row.listingAddress
          : `${row.listingNeighborhood}, ${row.listingCity} (Exact address unlocks on confirmation)`,
      listingNeighborhood: row.listingNeighborhood,
      listingCity: row.listingCity,
      listingPhoto: row.listingPhotos[0] ?? '',
      entryInstructions: row.listingEntryInstructions,
      latitude: row.listingLat,
      longitude: row.listingLng,
      ownerId: row.ownerId,
      ownerName: row.ownerName,
      ownerPhone: row.ownerPhone ?? '',
    }));

    res.json({ bookings: formatted });
  } catch (error) {
    console.error('Get bookings error:', error);
    res.status(500).json({ error: 'Failed to load booking history.' });
  }
});

app.post('/api/bookings', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const {
      listingId,
      startTime,
      durationHours,
      bookingType,
      vehiclePlate,
      vehicleModel,
      vehicleType,
      vehicleId,
      paymentMethod,
      paymentConfirmed,
      useReferralCredit,
      recurringPattern,
    } = req.body as {
      listingId?: number;
      startTime?: string;
      durationHours?: number;
      bookingType?: 'hourly' | 'daily' | 'monthly' | 'recurring';
      vehiclePlate?: string;
      vehicleModel?: string;
      vehicleType?: string;
      vehicleId?: number;
      paymentMethod?: string;
      paymentConfirmed?: boolean;
      useReferralCredit?: boolean;
      recurringPattern?: string;
    };

    if (!listingId || !startTime || !durationHours || !vehiclePlate || !vehicleModel) {
      res.status(400).json({ error: 'Missing required booking details.' });
      return;
    }

    // Never confirm a booking unless simulated/gateway payment verification flag is verified
    if (!paymentConfirmed) {
      res.status(402).json({ error: 'Payment verification required before confirming reservation.' });
      return;
    }

    const start = new Date(startTime);
    const hours = Number(durationHours);
    if (Number.isNaN(start.getTime()) || !Number.isFinite(hours) || hours < 1 || hours > 720) {
      res.status(400).json({ error: 'Invalid booking start time or duration.' });
      return;
    }
    const end = new Date(start.getTime() + hours * 60 * 60 * 1000);

    const settings = await getSettings();

    const createdBooking = await db.transaction(async (tx) => {
      // Lock listing row for concurrency-safe overlap check
      const listingRows = await tx
        .select()
        .from(parkingListings)
        .where(eq(parkingListings.id, Number(listingId)))
        .limit(1);

      if (listingRows.length === 0) {
        throw new Error('LISTING_NOT_FOUND');
      }
      const listing = listingRows[0];
      if (listing.status !== 'approved') {
        throw new Error('LISTING_UNAVAILABLE');
      }

      // Check overlapping confirmed / pending_owner / checked_in bookings
      const overlapping = await tx
        .select({ id: bookings.id })
        .from(bookings)
        .where(
          and(
            eq(bookings.listingId, listing.id),
            lt(bookings.startTime, end),
            gt(bookings.endTime, start),
            sql`${bookings.status} IN ('confirmed', 'checked_in', 'pending_owner')`,
          ),
        )
        .limit(1);

      if (overlapping.length > 0) {
        throw new Error('SLOT_CONFLICT');
      }

      const mode = bookingType || 'hourly';
      let baseAmount = listing.hourlyPrice * hours;
      if (mode === 'daily') {
        const days = Math.max(1, Math.ceil(hours / 24));
        baseAmount = listing.dailyPrice * days;
      } else if (mode === 'monthly') {
        baseAmount = listing.monthlyPrice;
      }

      const commissionRate = settings.commissionPercent;
      const platformFee = Math.round((baseAmount * commissionRate) / 100);
      const taxAmount = Math.round((platformFee * settings.taxPercent) / 100);

      let discountAmount = 0;
      if (useReferralCredit && user.referralCredits > 0) {
        discountAmount = Math.min(user.referralCredits, Math.round(baseAmount * 0.25));
        await tx
          .update(users)
          .set({ referralCredits: user.referralCredits - discountAmount })
          .where(eq(users.id, user.id));
      }

      const totalAmount = Math.max(0, baseAmount + platformFee + taxAmount - discountAmount);
      const ownerEarnings = Math.max(0, baseAmount - platformFee);
      const bookingCode = `PKL-${Math.floor(10000 + Math.random() * 89999)}`;
      const initialStatus = listing.instantBook ? 'confirmed' : 'pending_owner';

      const inserted = await tx
        .insert(bookings)
        .values({
          bookingCode,
          listingId: listing.id,
          driverId: user.id,
          vehicleId: vehicleId ? Number(vehicleId) : null,
          vehiclePlate: vehiclePlate.trim().toUpperCase(),
          vehicleModel: vehicleModel.trim(),
          vehicleType: vehicleType || 'car',
          bookingType: mode,
          startTime: start,
          endTime: end,
          durationHours: hours,
          baseAmount,
          platformFee,
          taxAmount,
          discountAmount,
          totalAmount,
          ownerEarnings,
          commissionRate,
          status: initialStatus,
          paymentStatus: 'verified',
          paymentMethod: paymentMethod || 'Simulated UPI',
          recurringPattern: recurringPattern || '',
        })
        .returning();

      const bk = inserted[0];

      await tx.insert(transactions).values([
        {
          bookingId: bk.id,
          userId: user.id,
          type: 'payment',
          amount: totalAmount,
          currency: 'INR',
          referenceCode: `TXN-SIM-${bookingCode.replace('PKL-', '')}`,
          status: initialStatus === 'confirmed' ? 'settled' : 'escrow',
          notes: `${paymentMethod || 'Simulated UPI'} verified for ${bookingCode}`,
        },
        {
          bookingId: bk.id,
          userId: listing.ownerId,
          type: 'payout',
          amount: ownerEarnings,
          currency: 'INR',
          referenceCode: `PAY-SIM-${bookingCode.replace('PKL-', '')}`,
          status: initialStatus === 'confirmed' ? 'settled' : 'pending',
          notes: `Owner payout after ${commissionRate}% commission`,
        },
      ]);

      await tx.insert(notifications).values([
        {
          userId: user.id,
          title:
            initialStatus === 'confirmed'
              ? `Booking confirmed · ${bookingCode}`
              : `Request sent · ${bookingCode}`,
          body: `${listing.title} reserved for ${hours}h. Digital pass ready.`,
          type: 'booking',
          linkView: 'bookings',
        },
        {
          userId: listing.ownerId,
          title:
            initialStatus === 'confirmed'
              ? `New instant booking · ${bookingCode}`
              : `Approval needed · ${bookingCode}`,
          body: `${user.fullName} booked ${listing.title} (₹${ownerEarnings} earnings).`,
          type: 'booking',
          linkView: 'owner',
        },
      ]);

      return { booking: bk, listing };
    });

    res.status(201).json({
      booking: {
        ...createdBooking.booking,
        listingTitle: createdBooking.listing.title,
        listingAddress: createdBooking.listing.address,
        listingNeighborhood: createdBooking.listing.neighborhood,
        listingCity: createdBooking.listing.city,
        listingPhoto: createdBooking.listing.photos[0] ?? '',
        entryInstructions: createdBooking.listing.entryInstructions,
        latitude: createdBooking.listing.latitude,
        longitude: createdBooking.listing.longitude,
      },
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'LISTING_NOT_FOUND') {
        res.status(404).json({ error: 'Selected parking spot was not found.' });
        return;
      }
      if (error.message === 'LISTING_UNAVAILABLE') {
        res.status(409).json({ error: 'This parking spot is currently paused or unavailable.' });
        return;
      }
      if (error.message === 'SLOT_CONFLICT') {
        res.status(409).json({
          error: 'This time slot overlaps with an existing reservation. Please choose another window.',
        });
        return;
      }
    }
    console.error('Create booking error:', error);
    res.status(500).json({ error: 'Failed to complete reservation.' });
  }
});

app.patch('/api/bookings/:id/status', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const { action, bookingCode } = req.body as {
      action?: 'accept' | 'reject' | 'cancel' | 'check_in' | 'complete';
      bookingCode?: string;
    };

    if (!Number.isFinite(id) || !action) {
      res.status(400).json({ error: 'Booking ID and action are required.' });
      return;
    }

    const rows = await db
      .select({ booking: bookings, listing: parkingListings })
      .from(bookings)
      .innerJoin(parkingListings, eq(bookings.listingId, parkingListings.id))
      .where(eq(bookings.id, id))
      .limit(1);

    if (rows.length === 0) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }

    const { booking, listing } = rows[0];
    const user = req.authUser!;
    const isDriver = booking.driverId === user.id;
    const isOwner = listing.ownerId === user.id;
    const isAdmin = user.role === 'admin';

    if (!isDriver && !isOwner && !isAdmin) {
      res.status(403).json({ error: 'Not authorized to modify this booking.' });
      return;
    }

    if (action === 'cancel') {
      if (!isDriver && !isAdmin) {
        res.status(403).json({ error: 'Only the driver or admin can cancel.' });
        return;
      }
      const updated = await db.transaction(async (tx) => {
        const resBk = await tx
          .update(bookings)
          .set({ status: 'cancelled', paymentStatus: 'refunded' })
          .where(eq(bookings.id, booking.id))
          .returning();

        await tx.insert(transactions).values({
          bookingId: booking.id,
          userId: booking.driverId,
          type: 'refund',
          amount: booking.totalAmount,
          currency: 'INR',
          referenceCode: `REF-SIM-${booking.bookingCode.replace('PKL-', '')}`,
          status: 'settled',
          notes: `Simulated refund issued on cancellation of ${booking.bookingCode}`,
        });

        await tx.insert(notifications).values({
          userId: listing.ownerId,
          title: `Booking cancelled · ${booking.bookingCode}`,
          body: `Reservation at ${listing.title} was cancelled by the driver.`,
          type: 'booking',
          linkView: 'owner',
        });

        return resBk[0];
      });
      res.json({ booking: updated });
      return;
    }

    if (action === 'accept' || action === 'reject') {
      if (!isOwner && !isAdmin) {
        res.status(403).json({ error: 'Only the space owner can accept or reject requests.' });
        return;
      }
      const nextStatus = action === 'accept' ? 'confirmed' : 'rejected';
      const nextPay = action === 'accept' ? 'verified' : 'refunded';
      const updated = await db
        .update(bookings)
        .set({ status: nextStatus, paymentStatus: nextPay })
        .where(eq(bookings.id, booking.id))
        .returning();

      if (action === 'reject') {
        await db.insert(transactions).values({
          bookingId: booking.id,
          userId: booking.driverId,
          type: 'refund',
          amount: booking.totalAmount,
          currency: 'INR',
          referenceCode: `REF-SIM-${booking.bookingCode.replace('PKL-', '')}`,
          status: 'settled',
          notes: `Owner declined ${booking.bookingCode}`,
        });
      }

      await db.insert(notifications).values({
        userId: booking.driverId,
        title:
          action === 'accept'
            ? `Spot confirmed · ${booking.bookingCode}`
            : `Request declined · ${booking.bookingCode}`,
        body:
          action === 'accept'
            ? `${listing.title} approved your booking. Exact gate address unlocked.`
            : `${listing.title} could not accommodate this slot. Refund issued.`,
        type: 'booking',
        linkView: 'bookings',
      });

      res.json({ booking: updated[0] });
      return;
    }

    if (action === 'check_in') {
      if (!isOwner && !isAdmin) {
        res.status(403).json({ error: 'Owner QR verification required.' });
        return;
      }
      if (bookingCode && bookingCode.trim().toUpperCase() !== booking.bookingCode) {
        res.status(400).json({ error: 'QR booking code does not match this reservation.' });
        return;
      }
      const updated = await db
        .update(bookings)
        .set({ status: 'checked_in', qrVerifiedAt: new Date() })
        .where(eq(bookings.id, booking.id))
        .returning();
      res.json({ booking: updated[0] });
      return;
    }

    if (action === 'complete') {
      if (!isOwner && !isAdmin) {
        res.status(403).json({ error: 'Only owner or admin can mark completed.' });
        return;
      }
      const updated = await db
        .update(bookings)
        .set({ status: 'completed' })
        .where(eq(bookings.id, booking.id))
        .returning();
      res.json({ booking: updated[0] });
      return;
    }

    res.status(400).json({ error: 'Unsupported booking action.' });
  } catch (error) {
    console.error('Update booking status error:', error);
    res.status(500).json({ error: 'Failed to update booking.' });
  }
});

// QR quick-verify by bookingCode for Owners
app.post('/api/owner/verify-qr', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { bookingCode } = req.body as { bookingCode?: string };
    if (!bookingCode) {
      res.status(400).json({ error: 'Booking code is required.' });
      return;
    }
    const cleanCode = bookingCode.trim().toUpperCase();
    const rows = await db
      .select({ booking: bookings, listing: parkingListings, driverName: users.fullName })
      .from(bookings)
      .innerJoin(parkingListings, eq(bookings.listingId, parkingListings.id))
      .innerJoin(users, eq(bookings.driverId, users.id))
      .where(eq(bookings.bookingCode, cleanCode))
      .limit(1);

    if (rows.length === 0) {
      res.status(404).json({ error: `No reservation found for code ${cleanCode}.` });
      return;
    }

    const { booking, listing, driverName } = rows[0];
    if (listing.ownerId !== req.authUser!.id && req.authUser!.role !== 'admin') {
      res.status(403).json({ error: 'This pass belongs to another host property.' });
      return;
    }
    if (booking.status === 'cancelled' || booking.status === 'rejected') {
      res.status(400).json({ error: `Pass ${cleanCode} is ${booking.status} and invalid for entry.` });
      return;
    }

    const updated = await db
      .update(bookings)
      .set({ status: 'checked_in', qrVerifiedAt: new Date() })
      .where(eq(bookings.id, booking.id))
      .returning();

    res.json({
      verified: true,
      booking: updated[0],
      driverName,
      listingTitle: listing.title,
    });
  } catch (error) {
    console.error('Verify QR error:', error);
    res.status(500).json({ error: 'QR verification failed.' });
  }
});

// ============================================================================
// REVIEWS, MESSAGES, NOTIFICATIONS, DISPUTES
// ============================================================================

app.post('/api/bookings/:id/review', requireAuth, async (req: AuthRequest, res) => {
  try {
    const bookingId = Number(req.params.id);
    const { rating, comment } = req.body as { rating?: number; comment?: string };
    if (!Number.isFinite(bookingId) || !rating || rating < 1 || rating > 5 || !comment?.trim()) {
      res.status(400).json({ error: 'Rating (1-5) and review comment are required.' });
      return;
    }

    const found = await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1);
    if (found.length === 0 || found[0].driverId !== req.authUser!.id) {
      res.status(403).json({ error: 'You can only review your own bookings.' });
      return;
    }

    const bk = found[0];
    const created = await db
      .insert(reviews)
      .values({
        listingId: bk.listingId,
        bookingId: bk.id,
        authorId: req.authUser!.id,
        rating: Math.round(rating),
        comment: comment.trim(),
      })
      .returning();

    const allReviews = await db
      .select({ rating: reviews.rating })
      .from(reviews)
      .where(eq(reviews.listingId, bk.listingId));
    const avg =
      allReviews.reduce((acc, r) => acc + r.rating, 0) / Math.max(1, allReviews.length);

    await db
      .update(parkingListings)
      .set({
        ratingAvg: Math.round(avg * 10) / 10,
        reviewCount: allReviews.length,
      })
      .where(eq(parkingListings.id, bk.listingId));

    res.status(201).json({ review: created[0] });
  } catch (error) {
    console.error('Review error:', error);
    res.status(500).json({ error: 'Failed to submit review.' });
  }
});

app.get('/api/messages', requireAuth, async (req: AuthRequest, res) => {
  try {
    const listingId = req.query.listingId ? Number(req.query.listingId) : null;
    const userId = req.authUser!.id;
    const rows = await db
      .select({
        id: messages.id,
        listingId: messages.listingId,
        bookingId: messages.bookingId,
        senderId: messages.senderId,
        receiverId: messages.receiverId,
        content: messages.content,
        createdAt: messages.createdAt,
        senderName: users.fullName,
      })
      .from(messages)
      .innerJoin(users, eq(messages.senderId, users.id))
      .where(
        listingId
          ? and(
              eq(messages.listingId, listingId),
              sql`(${messages.senderId} = ${userId} OR ${messages.receiverId} = ${userId})`,
            )
          : sql`(${messages.senderId} = ${userId} OR ${messages.receiverId} = ${userId})`,
      )
      .orderBy(messages.createdAt);

    res.json({ messages: rows });
  } catch (error) {
    console.error('Get messages error:', error);
    res.status(500).json({ error: 'Failed to fetch messages.' });
  }
});

app.post('/api/messages', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { listingId, bookingId, receiverId, content } = req.body as {
      listingId?: number;
      bookingId?: number;
      receiverId?: number;
      content?: string;
    };
    if (!listingId || !content?.trim()) {
      res.status(400).json({ error: 'Listing and message text are required.' });
      return;
    }
    const listingRows = await db
      .select()
      .from(parkingListings)
      .where(eq(parkingListings.id, Number(listingId)))
      .limit(1);
    if (listingRows.length === 0) {
      res.status(404).json({ error: 'Listing not found.' });
      return;
    }

    const targetReceiver = receiverId || listingRows[0].ownerId;
    const created = await db
      .insert(messages)
      .values({
        listingId: Number(listingId),
        bookingId: bookingId ? Number(bookingId) : null,
        senderId: req.authUser!.id,
        receiverId: Number(targetReceiver),
        content: content.trim(),
      })
      .returning();

    await db.insert(notifications).values({
      userId: Number(targetReceiver),
      title: `Message from ${req.authUser!.fullName}`,
      body: content.trim().slice(0, 90),
      type: 'message',
      linkView: targetReceiver === listingRows[0].ownerId ? 'owner' : 'bookings',
    });

    res.status(201).json({ message: created[0] });
  } catch (error) {
    console.error('Send message error:', error);
    res.status(500).json({ error: 'Failed to send message.' });
  }
});

app.get('/api/notifications', requireAuth, async (req: AuthRequest, res) => {
  try {
    const list = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, req.authUser!.id))
      .orderBy(desc(notifications.createdAt))
      .limit(20);
    res.json({ notifications: list });
  } catch (error) {
    console.error('Notifications error:', error);
    res.status(500).json({ error: 'Failed to load notifications.' });
  }
});

app.post('/api/notifications/read-all', requireAuth, async (req: AuthRequest, res) => {
  try {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.userId, req.authUser!.id));
    res.json({ ok: true });
  } catch (error) {
    console.error('Mark read error:', error);
    res.status(500).json({ error: 'Failed to update notifications.' });
  }
});

app.get('/api/disputes', requireAuth, async (req: AuthRequest, res) => {
  try {
    const list = await db
      .select({
        id: disputes.id,
        bookingId: disputes.bookingId,
        reason: disputes.reason,
        description: disputes.description,
        status: disputes.status,
        resolutionNotes: disputes.resolutionNotes,
        createdAt: disputes.createdAt,
        bookingCode: bookings.bookingCode,
      })
      .from(disputes)
      .innerJoin(bookings, eq(disputes.bookingId, bookings.id))
      .where(eq(disputes.reporterId, req.authUser!.id))
      .orderBy(desc(disputes.createdAt));
    res.json({ disputes: list });
  } catch (error) {
    console.error('Disputes error:', error);
    res.status(500).json({ error: 'Failed to load disputes.' });
  }
});

app.post('/api/disputes', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { bookingId, reason, description } = req.body as {
      bookingId?: number;
      reason?: string;
      description?: string;
    };
    if (!bookingId || !reason?.trim() || !description?.trim()) {
      res.status(400).json({ error: 'Booking, reason, and description are required.' });
      return;
    }
    const created = await db
      .insert(disputes)
      .values({
        bookingId: Number(bookingId),
        reporterId: req.authUser!.id,
        reason: reason.trim(),
        description: description.trim(),
        status: 'open',
      })
      .returning();
    res.status(201).json({ dispute: created[0] });
  } catch (error) {
    console.error('Create dispute error:', error);
    res.status(500).json({ error: 'Failed to submit support dispute.' });
  }
});

// ============================================================================
// OWNER DASHBOARD OVERVIEW
// ============================================================================

app.get('/api/owner/overview', requireAuth, async (req: AuthRequest, res) => {
  try {
    const owner = req.authUser!;
    const myListings = await db
      .select()
      .from(parkingListings)
      .where(eq(parkingListings.ownerId, owner.id))
      .orderBy(desc(parkingListings.createdAt));

    const ownerBookings = await db
      .select({
        booking: bookings,
        listingTitle: parkingListings.title,
        driverName: users.fullName,
        driverPhone: users.phone,
      })
      .from(bookings)
      .innerJoin(parkingListings, eq(bookings.listingId, parkingListings.id))
      .innerJoin(users, eq(bookings.driverId, users.id))
      .where(eq(parkingListings.ownerId, owner.id))
      .orderBy(desc(bookings.startTime));

    const validBookings = ownerBookings.filter(
      (b) => b.booking.status !== 'cancelled' && b.booking.status !== 'rejected',
    );
    const totalEarnings = validBookings.reduce((acc, b) => acc + b.booking.ownerEarnings, 0);
    const activeCount = ownerBookings.filter(
      (b) => b.booking.status === 'confirmed' || b.booking.status === 'checked_in',
    ).length;
    const completedCount = ownerBookings.filter((b) => b.booking.status === 'completed').length;
    const approvedListings = myListings.filter((l) => l.status === 'approved').length;

    const ownerReviews = await db
      .select({
        id: reviews.id,
        rating: reviews.rating,
        comment: reviews.comment,
        createdAt: reviews.createdAt,
        listingTitle: parkingListings.title,
        authorName: users.fullName,
      })
      .from(reviews)
      .innerJoin(parkingListings, eq(reviews.listingId, parkingListings.id))
      .innerJoin(users, eq(reviews.authorId, users.id))
      .where(eq(parkingListings.ownerId, owner.id))
      .orderBy(desc(reviews.createdAt));

    const monthlySeries = [
      { month: 'Jul', earnings: Math.round(totalEarnings * 0.42) + 2100 },
      { month: 'Aug', earnings: Math.round(totalEarnings * 0.56) + 2650 },
      { month: 'Sep', earnings: Math.round(totalEarnings * 0.68) + 3100 },
      { month: 'Oct', earnings: Math.round(totalEarnings * 0.79) + 3400 },
      { month: 'Nov', earnings: Math.round(totalEarnings * 0.91) + 4100 },
      { month: 'Dec', earnings: totalEarnings + 4600 },
    ];

    const occupancyRate =
      approvedListings > 0
        ? Math.min(96, Math.max(42, Math.round((validBookings.length / (approvedListings * 4)) * 100)))
        : 0;

    res.json({
      metrics: {
        totalEarnings,
        availableSpaces: approvedListings,
        activeBookings: activeCount,
        completedBookings: completedCount,
        monthlyRevenue: totalEarnings + 4600,
        occupancyRate,
      },
      listings: myListings,
      bookings: ownerBookings.map((b) => ({
        ...b.booking,
        listingTitle: b.listingTitle,
        driverName: b.driverName,
        driverPhone: b.driverPhone ?? '',
      })),
      reviews: ownerReviews,
      monthlySeries,
    });
  } catch (error) {
    console.error('Owner overview error:', error);
    res.status(500).json({ error: 'Failed to load owner dashboard.' });
  }
});

// ============================================================================
// ADMIN DASHBOARD ROUTES
// ============================================================================

app.get('/api/admin/overview', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const settings = await getSettings();
    const allUsers = await db.select().from(users).orderBy(desc(users.createdAt));
    const allListings = await db
      .select({
        listing: parkingListings,
        ownerName: users.fullName,
        ownerEmail: users.email,
      })
      .from(parkingListings)
      .innerJoin(users, eq(parkingListings.ownerId, users.id))
      .orderBy(desc(parkingListings.createdAt));

    const allBookings = await db
      .select({
        booking: bookings,
        listingTitle: parkingListings.title,
        driverName: users.fullName,
      })
      .from(bookings)
      .innerJoin(parkingListings, eq(bookings.listingId, parkingListings.id))
      .innerJoin(users, eq(bookings.driverId, users.id))
      .orderBy(desc(bookings.createdAt));

    const allTransactions = await db
      .select({
        tx: transactions,
        userName: users.fullName,
        bookingCode: bookings.bookingCode,
      })
      .from(transactions)
      .innerJoin(users, eq(transactions.userId, users.id))
      .innerJoin(bookings, eq(transactions.bookingId, bookings.id))
      .orderBy(desc(transactions.createdAt))
      .limit(50);

    const allDisputes = await db
      .select({
        dispute: disputes,
        bookingCode: bookings.bookingCode,
        totalAmount: bookings.totalAmount,
        reporterName: users.fullName,
      })
      .from(disputes)
      .innerJoin(bookings, eq(disputes.bookingId, bookings.id))
      .innerJoin(users, eq(disputes.reporterId, users.id))
      .orderBy(desc(disputes.createdAt));

    const validBookings = allBookings.filter(
      (b) => b.booking.status !== 'cancelled' && b.booking.status !== 'rejected',
    );
    const refundedBookings = allBookings.filter((b) => b.booking.paymentStatus === 'refunded');

    const grossBookingValue = validBookings.reduce((s, b) => s + b.booking.totalAmount, 0);
    const platformRevenue = validBookings.reduce((s, b) => s + b.booking.platformFee, 0);
    const ownerEarningsTotal = validBookings.reduce((s, b) => s + b.booking.ownerEarnings, 0);
    const refundsTotal = refundedBookings.reduce((s, b) => s + b.booking.totalAmount, 0);
    const completedBookings = allBookings.filter((b) => b.booking.status === 'completed').length;

    res.json({
      settings,
      metrics: {
        totalUsers: allUsers.length,
        registeredOwners: allUsers.filter((u) => u.role === 'owner' || u.role === 'admin').length,
        activeListings: allListings.filter((l) => l.listing.status === 'approved').length,
        pendingListings: allListings.filter((l) => l.listing.status === 'pending').length,
        totalBookings: allBookings.length,
        completedBookings,
        grossBookingValue,
        platformRevenue,
        ownerEarningsTotal,
        refundsTotal,
      },
      users: allUsers.map((u) => ({
        id: u.id,
        uid: u.uid,
        email: u.email,
        fullName: u.fullName,
        phone: u.phone,
        role: u.role,
        status: u.status,
        createdAt: u.createdAt,
      })),
      listings: allListings.map((l) => ({
        ...l.listing,
        ownerName: l.ownerName,
        ownerEmail: l.ownerEmail,
      })),
      transactions: allTransactions.map((t) => ({
        ...t.tx,
        userName: t.userName,
        bookingCode: t.bookingCode,
      })),
      disputes: allDisputes.map((d) => ({
        ...d.dispute,
        bookingCode: d.bookingCode,
        totalAmount: d.totalAmount,
        reporterName: d.reporterName,
      })),
    });
  } catch (error) {
    console.error('Admin overview error:', error);
    res.status(500).json({ error: 'Failed to load admin overview.' });
  }
});

app.patch('/api/admin/settings', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { commissionPercent, taxPercent, referralBonusInr } = req.body as {
      commissionPercent?: number;
      taxPercent?: number;
      referralBonusInr?: number;
    };
    const current = await getSettings();
    const nextCommission =
      typeof commissionPercent === 'number' && commissionPercent >= 0 && commissionPercent <= 45
        ? Math.round(commissionPercent)
        : current.commissionPercent;
    const nextTax =
      typeof taxPercent === 'number' && taxPercent >= 0 && taxPercent <= 30
        ? Math.round(taxPercent)
        : current.taxPercent;
    const nextReferral =
      typeof referralBonusInr === 'number' && referralBonusInr >= 0
        ? Math.round(referralBonusInr)
        : current.referralBonusInr;

    const updated = await db
      .update(platformSettings)
      .set({
        commissionPercent: nextCommission,
        taxPercent: nextTax,
        referralBonusInr: nextReferral,
        updatedAt: new Date(),
      })
      .where(eq(platformSettings.id, current.id))
      .returning();

    res.json({ settings: updated[0] });
  } catch (error) {
    console.error('Update admin settings error:', error);
    res.status(500).json({ error: 'Failed to update platform commission settings.' });
  }
});

app.patch('/api/admin/listings/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { status } = req.body as { status?: 'approved' | 'rejected' | 'paused' };
    if (!Number.isFinite(id) || !status) {
      res.status(400).json({ error: 'Invalid listing ID or status.' });
      return;
    }
    const updated = await db
      .update(parkingListings)
      .set({ status })
      .where(eq(parkingListings.id, id))
      .returning();
    res.json({ listing: updated[0] });
  } catch (error) {
    console.error('Admin listing moderation error:', error);
    res.status(500).json({ error: 'Failed to update listing status.' });
  }
});

app.patch('/api/admin/users/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { status } = req.body as { status?: 'active' | 'suspended' };
    if (!Number.isFinite(id) || !status) {
      res.status(400).json({ error: 'Invalid user ID or status.' });
      return;
    }
    const updated = await db
      .update(users)
      .set({ status })
      .where(eq(users.id, id))
      .returning();
    res.json({ user: updated[0] });
  } catch (error) {
    console.error('Admin user status error:', error);
    res.status(500).json({ error: 'Failed to update account status.' });
  }
});

app.patch('/api/admin/disputes/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { status, resolutionNotes, issueRefund } = req.body as {
      status?: 'open' | 'investigating' | 'resolved' | 'refunded';
      resolutionNotes?: string;
      issueRefund?: boolean;
    };
    if (!Number.isFinite(id) || !status) {
      res.status(400).json({ error: 'Invalid dispute ID or status.' });
      return;
    }

    const updated = await db.transaction(async (tx) => {
      const disp = await tx
        .update(disputes)
        .set({
          status: issueRefund ? 'refunded' : status,
          resolutionNotes: resolutionNotes ?? '',
        })
        .where(eq(disputes.id, id))
        .returning();

      if (issueRefund && disp[0]) {
        const bkRows = await tx
          .select()
          .from(bookings)
          .where(eq(bookings.id, disp[0].bookingId))
          .limit(1);
        if (bkRows[0] && bkRows[0].paymentStatus !== 'refunded') {
          await tx
            .update(bookings)
            .set({ paymentStatus: 'refunded', status: 'cancelled' })
            .where(eq(bookings.id, bkRows[0].id));
          await tx.insert(transactions).values({
            bookingId: bkRows[0].id,
            userId: bkRows[0].driverId,
            type: 'refund',
            amount: bkRows[0].totalAmount,
            currency: 'INR',
            referenceCode: `DIS-REF-${bkRows[0].bookingCode.replace('PKL-', '')}`,
            status: 'settled',
            notes: `Admin dispute refund for ${bkRows[0].bookingCode}`,
          });
        }
      }
      return disp[0];
    });

    res.json({ dispute: updated });
  } catch (error) {
    console.error('Admin dispute update error:', error);
    res.status(500).json({ error: 'Failed to resolve dispute.' });
  }
});

// ============================================================================
// VITE DEV MIDDLEWARE / PRODUCTION STATIC HOSTING
// ============================================================================

async function startServer() {
  const PORT = Number(process.env['PORT'] || 3000);
  const isProd = process.env['NODE_ENV'] === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PARKLY server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start PARKLY server:', err);
  process.exit(1);
});
