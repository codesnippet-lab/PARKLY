import { count } from 'drizzle-orm';
import { db, ensureEmbeddedSchema } from './index.ts';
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
} from './schema.ts';
import { hashPassword } from '../middleware/auth.ts';

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = runSeed().catch((err) => {
    seedPromise = null;
    console.error('Seed check error:', err);
  });
  return seedPromise;
}

async function runSeed(): Promise<void> {
  await ensureEmbeddedSchema();
  const existingSettings = await db.select({ value: count() }).from(platformSettings);
  if ((existingSettings[0]?.value ?? 0) === 0) {
    await db.insert(platformSettings).values({
      commissionPercent: 15,
      taxPercent: 18,
      referralBonusInr: 100,
    });
  }

  const existingUsers = await db.select({ value: count() }).from(users);
  if ((existingUsers[0]?.value ?? 0) > 0) {
    return;
  }

  const demoPassHash = hashPassword('ParklyDemo@2026');

  const insertedUsers = await db
    .insert(users)
    .values([
      {
        uid: 'demo-driver-aarav',
        email: 'driver@parkly.demo',
        passwordHash: demoPassHash,
        fullName: 'Aarav Mehta',
        phone: '+91 98450 11223',
        photoUrl: '',
        role: 'seeker',
        activeMode: 'seeker',
        status: 'active',
        referralCode: 'AARAV150',
        referralCredits: 250,
      },
      {
        uid: 'demo-owner-kavya',
        email: 'owner@parkly.demo',
        passwordHash: demoPassHash,
        fullName: 'Kavya Nair',
        phone: '+91 98201 44556',
        photoUrl: '',
        role: 'owner',
        activeMode: 'owner',
        status: 'active',
        referralCode: 'KAVYA200',
        referralCredits: 100,
      },
      {
        uid: 'demo-owner-rohan',
        email: 'rohan.kapoor@parkly.demo',
        passwordHash: demoPassHash,
        fullName: 'Rohan Kapoor',
        phone: '+91 98112 77889',
        photoUrl: '',
        role: 'owner',
        activeMode: 'owner',
        status: 'active',
        referralCode: 'ROHAN100',
        referralCredits: 100,
      },
      {
        uid: 'demo-admin-parkly',
        email: 'admin@parkly.demo',
        passwordHash: demoPassHash,
        fullName: 'Siddharth Rao (Admin)',
        phone: '+91 99000 10001',
        photoUrl: '',
        role: 'admin',
        activeMode: 'seeker',
        status: 'active',
        referralCode: 'ADMIN01',
        referralCredits: 500,
      },
    ])
    .returning();

  const driver = insertedUsers[0];
  const owner1 = insertedUsers[1];
  const owner2 = insertedUsers[2];

  const insertedVehicles = await db
    .insert(vehicles)
    .values([
      {
        userId: driver.id,
        vehicleType: 'ev',
        makeModel: 'Tata Nexon EV Max',
        plateNumber: 'KA 03 EV 4821',
        color: 'Teal Oxide',
        isDefault: true,
      },
      {
        userId: driver.id,
        vehicleType: 'car',
        makeModel: 'Hyundai Creta SX',
        plateNumber: 'KA 05 MJ 9012',
        color: 'Abyss Black',
        isDefault: false,
      },
      {
        userId: driver.id,
        vehicleType: 'bike',
        makeModel: 'Ather 450X',
        plateNumber: 'KA 01 EV 2209',
        color: 'Space Grey',
        isDefault: false,
      },
    ])
    .returning();

  const imgBasement = '/src/assets/images/spot_covered_basement_1796970804327.jpg';
  const imgVilla = '/src/assets/images/spot_driveway_villa_1796970808386.jpg';
  const imgCommercial = '/src/assets/images/spot_commercial_hub_1796970804825.jpg';
  const imgEv = '/src/assets/images/spot_ev_charging_bay_1796970807038.jpg';
  const imgSociety = '/src/assets/images/spot_gated_society_1796970809026.jpg';

  const insertedListings = await db
    .insert(parkingListings)
    .values([
      {
        ownerId: owner1.id,
        title: '100 Feet Road Shaded Villa Bay',
        description:
          'Private gated stone-paved carport just 180 meters from Indiranagar Metro and 100ft Road cafes. Automated sliding gate with keypad access and dedicated lighting.',
        address: '42, 12th Main Road, HAL 2nd Stage, Indiranagar, Bengaluru 560008',
        city: 'Bengaluru',
        neighborhood: 'Indiranagar',
        latitude: 12.9718,
        longitude: 77.6412,
        parkingType: 'driveway',
        vehicleCompatibility: ['car', 'suv', 'bike', 'ev'],
        isCovered: true,
        hasEvCharging: false,
        hasCctv: true,
        hasSecurityGuard: false,
        is24x7: true,
        instantBook: true,
        dimensions: '19 ft × 9.5 ft · 8 ft clearance',
        entryInstructions:
          'Enter via 12th Main lane. Tap the 4-digit PIN on the teak gate keypad or scan your PARKLY QR pass at the wall scanner.',
        cancellationPolicy: 'Free cancellation up to 2 hours before arrival',
        hourlyPrice: 65,
        dailyPrice: 420,
        monthlyPrice: 5400,
        photos: [imgVilla, imgSociety],
        availabilityDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        openTime: '00:00',
        closeTime: '23:59',
        status: 'approved',
        ratingAvg: 4.9,
        reviewCount: 2,
      },
      {
        ownerId: owner1.id,
        title: 'Koramangala Tech Courtyard EV Bay',
        description:
          'Dedicated residential courtyard bay equipped with a 7.4kW Type-2 AC fast wallbox charger. Ideal for daily office commuters in Koramangala 4th Block.',
        address: '18, 4th Block, Near Sony World Junction, Koramangala, Bengaluru 560034',
        city: 'Bengaluru',
        neighborhood: 'Koramangala',
        latitude: 12.9352,
        longitude: 77.6245,
        parkingType: 'society',
        vehicleCompatibility: ['car', 'ev', 'suv'],
        isCovered: false,
        hasEvCharging: true,
        hasCctv: true,
        hasSecurityGuard: true,
        is24x7: true,
        instantBook: true,
        dimensions: '18 ft × 9 ft · Open overhead',
        entryInstructions:
          'Show your PARKLY Digital Pass QR code to the gate security desk. Bay #EV-02 is immediately to the right of the lobby courtyard.',
        cancellationPolicy: 'Free cancellation up to 1 hour before arrival',
        hourlyPrice: 85,
        dailyPrice: 550,
        monthlyPrice: 6800,
        photos: [imgEv, imgSociety],
        availabilityDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        openTime: '06:00',
        closeTime: '23:00',
        status: 'approved',
        ratingAvg: 4.8,
        reviewCount: 1,
      },
      {
        ownerId: owner2.id,
        title: 'BKC Tower B Underground Smart Bay',
        description:
          'Climate-protected P2 basement parking slot inside a Grade-A commercial complex in Bandra Kurla Complex with ANPR boom barrier and 24/7 security patrol.',
        address: 'Level P2, Bay 48, Tower B, G Block BKC, Bandra East, Mumbai 400051',
        city: 'Mumbai',
        neighborhood: 'BKC',
        latitude: 19.0653,
        longitude: 72.8681,
        parkingType: 'commercial',
        vehicleCompatibility: ['car', 'suv', 'ev'],
        isCovered: true,
        hasEvCharging: true,
        hasCctv: true,
        hasSecurityGuard: true,
        is24x7: true,
        instantBook: true,
        dimensions: '18.5 ft × 9 ft · 7.2 ft height limit',
        entryInstructions:
          'Drive up to Tower B Visitor Ramp. Scan QR pass at boom barrier terminal to lift the gate and proceed to P2 Bay 48.',
        cancellationPolicy: 'Free cancellation up to 4 hours before arrival',
        hourlyPrice: 120,
        dailyPrice: 780,
        monthlyPrice: 9500,
        photos: [imgCommercial, imgBasement],
        availabilityDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
        openTime: '00:00',
        closeTime: '23:59',
        status: 'approved',
        ratingAvg: 4.9,
        reviewCount: 1,
      },
      {
        ownerId: owner2.id,
        title: 'Pali Hill Canopy Residence Slot',
        description:
          'Shaded tensile-canopy apartment parking slot tucked off Pali Mala Road, Bandra West. Safe for overnight stays and weekend dining visits.',
        address: 'Bay 22, SeaBreeze Enclave, Pali Hill, Bandra West, Mumbai 400050',
        city: 'Mumbai',
        neighborhood: 'Bandra West',
        latitude: 19.0607,
        longitude: 72.8295,
        parkingType: 'society',
        vehicleCompatibility: ['car', 'suv', 'bike'],
        isCovered: true,
        hasEvCharging: false,
        hasCctv: true,
        hasSecurityGuard: true,
        is24x7: true,
        instantBook: false,
        dimensions: '17.5 ft × 8.5 ft · Canopy height 8.5 ft',
        entryInstructions:
          'Intercom Flat 302 at main gate or show approved QR booking to watchman. Slot 22 is directly beneath the beige shade canopy.',
        cancellationPolicy: 'Full refund if cancelled 3 hours prior',
        hourlyPrice: 90,
        dailyPrice: 590,
        monthlyPrice: 7200,
        photos: [imgSociety, imgVilla],
        availabilityDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        openTime: '00:00',
        closeTime: '23:59',
        status: 'approved',
        ratingAvg: 4.7,
        reviewCount: 1,
      },
      {
        ownerId: owner1.id,
        title: 'HSR Sector 2 Covered Basement Slot',
        description:
          'Quiet residential basement slot near 27th Main HSR Layout with LED lighting, epoxy floor, and fast pillar EV charger.',
        address: 'Basement Level 1, Slot 14, 27th Main Rd, HSR Sector 2, Bengaluru 560102',
        city: 'Bengaluru',
        neighborhood: 'HSR Layout',
        latitude: 12.9116,
        longitude: 77.6474,
        parkingType: 'basement',
        vehicleCompatibility: ['car', 'ev', 'bike'],
        isCovered: true,
        hasEvCharging: true,
        hasCctv: true,
        hasSecurityGuard: false,
        is24x7: true,
        instantBook: true,
        dimensions: '17 ft × 8.5 ft · 7.5 ft ceiling',
        entryInstructions:
          'Roll-up basement shutter opens automatically when you enter PIN 4490 at the ramp keypad.',
        cancellationPolicy: 'Free cancellation up to 2 hours before arrival',
        hourlyPrice: 55,
        dailyPrice: 360,
        monthlyPrice: 4500,
        photos: [imgBasement, imgEv],
        availabilityDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        openTime: '00:00',
        closeTime: '23:59',
        status: 'approved',
        ratingAvg: 4.8,
        reviewCount: 0,
      },
      {
        ownerId: owner2.id,
        title: 'CyberHub Express Executive Garage',
        description:
          'Covered executive parking bay 2 minutes walk from DLF CyberHub and Rapid Metro station. Two-wheeler and four-wheeler bays available.',
        address: 'Gate 3, DLF Phase 2 Executive Block, Gurugram, Delhi NCR 122002',
        city: 'Delhi NCR',
        neighborhood: 'CyberHub Gurugram',
        latitude: 28.495,
        longitude: 77.0895,
        parkingType: 'commercial',
        vehicleCompatibility: ['car', 'suv', 'bike', 'ev'],
        isCovered: true,
        hasEvCharging: true,
        hasCctv: true,
        hasSecurityGuard: true,
        is24x7: true,
        instantBook: true,
        dimensions: '19 ft × 9.5 ft · Wide turning radius',
        entryInstructions:
          'Approach Gate 3 boom barrier and scan your PARKLY QR pass. Guard will direct you to Bay E-09.',
        cancellationPolicy: 'Free cancellation up to 2 hours before arrival',
        hourlyPrice: 80,
        dailyPrice: 500,
        monthlyPrice: 6200,
        photos: [imgCommercial, imgSociety],
        availabilityDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        openTime: '00:00',
        closeTime: '23:59',
        status: 'approved',
        ratingAvg: 4.9,
        reviewCount: 0,
      },
      {
        ownerId: owner1.id,
        title: 'Whitefield Tech Park Villa Driveway',
        description:
          'Spacious shaded driveway 400m from ITPL Main Gate. Ideal for full-day work commuters looking for guaranteed stress-free parking.',
        address: 'Plot 9, Brookefield Enclave, Whitefield, Bengaluru 560066',
        city: 'Bengaluru',
        neighborhood: 'Whitefield',
        latitude: 12.9855,
        longitude: 77.7363,
        parkingType: 'driveway',
        vehicleCompatibility: ['car', 'suv', 'bike'],
        isCovered: true,
        hasEvCharging: false,
        hasCctv: true,
        hasSecurityGuard: false,
        is24x7: false,
        instantBook: true,
        dimensions: '20 ft × 10 ft · Fits large SUVs',
        entryInstructions:
          'Park inside the green wrought-iron gate on the left cobblestone bay. Do not block the pedestrian walkway.',
        cancellationPolicy: 'Free cancellation up to 2 hours before arrival',
        hourlyPrice: 45,
        dailyPrice: 280,
        monthlyPrice: 3600,
        photos: [imgVilla, imgBasement],
        availabilityDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
        openTime: '07:00',
        closeTime: '22:00',
        status: 'approved',
        ratingAvg: 4.7,
        reviewCount: 0,
      },
      {
        ownerId: owner2.id,
        title: 'Connaught Place Outer Circle Courtyard',
        description:
          'Rare private gated parking off Outer Circle Block M, Connaught Place. Avoid street towing and park steps from Janpath.',
        address: 'Block M Rear Courtyard, Connaught Place, New Delhi 110001',
        city: 'Delhi NCR',
        neighborhood: 'Connaught Place',
        latitude: 28.6315,
        longitude: 77.2167,
        parkingType: 'society',
        vehicleCompatibility: ['car', 'bike'],
        isCovered: false,
        hasEvCharging: false,
        hasCctv: true,
        hasSecurityGuard: true,
        is24x7: true,
        instantBook: true,
        dimensions: '16.5 ft × 8 ft · Sedan & Hatchback',
        entryInstructions:
          'Turn right after Block M arcade arch. Show booking code to courtyard attendant.',
        cancellationPolicy: 'Free cancellation up to 2 hours before arrival',
        hourlyPrice: 100,
        dailyPrice: 640,
        monthlyPrice: 7800,
        photos: [imgSociety, imgCommercial],
        availabilityDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        openTime: '00:00',
        closeTime: '23:59',
        status: 'pending',
        ratingAvg: 4.6,
        reviewCount: 0,
      },
    ])
    .returning();

  const now = new Date();
  const yesterdayStart = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const yesterdayEnd = new Date(yesterdayStart.getTime() + 4 * 60 * 60 * 1000);
  const tomorrowStart = new Date(now.getTime() + 18 * 60 * 60 * 1000);
  const tomorrowEnd = new Date(tomorrowStart.getTime() + 3 * 60 * 60 * 1000);
  const nextWeekStart = new Date(now.getTime() + 72 * 60 * 60 * 1000);
  const nextWeekEnd = new Date(nextWeekStart.getTime() + 6 * 60 * 60 * 1000);

  const insertedBookings = await db
    .insert(bookings)
    .values([
      {
        bookingCode: 'PKL-84920',
        listingId: insertedListings[0].id,
        driverId: driver.id,
        vehicleId: insertedVehicles[1].id,
        vehiclePlate: 'KA 05 MJ 9012',
        vehicleModel: 'Hyundai Creta SX',
        vehicleType: 'car',
        bookingType: 'hourly',
        startTime: yesterdayStart,
        endTime: yesterdayEnd,
        durationHours: 4,
        baseAmount: 260,
        platformFee: 39,
        taxAmount: 7,
        discountAmount: 0,
        totalAmount: 306,
        ownerEarnings: 221,
        commissionRate: 15,
        status: 'completed',
        paymentStatus: 'verified',
        paymentMethod: 'Simulated UPI',
        qrVerifiedAt: yesterdayStart,
      },
      {
        bookingCode: 'PKL-91204',
        listingId: insertedListings[1].id,
        driverId: driver.id,
        vehicleId: insertedVehicles[0].id,
        vehiclePlate: 'KA 03 EV 4821',
        vehicleModel: 'Tata Nexon EV Max',
        vehicleType: 'ev',
        bookingType: 'hourly',
        startTime: tomorrowStart,
        endTime: tomorrowEnd,
        durationHours: 3,
        baseAmount: 255,
        platformFee: 38,
        taxAmount: 7,
        discountAmount: 0,
        totalAmount: 300,
        ownerEarnings: 217,
        commissionRate: 15,
        status: 'confirmed',
        paymentStatus: 'verified',
        paymentMethod: 'Simulated Card',
      },
      {
        bookingCode: 'PKL-77315',
        listingId: insertedListings[3].id,
        driverId: driver.id,
        vehicleId: insertedVehicles[1].id,
        vehiclePlate: 'KA 05 MJ 9012',
        vehicleModel: 'Hyundai Creta SX',
        vehicleType: 'car',
        bookingType: 'hourly',
        startTime: nextWeekStart,
        endTime: nextWeekEnd,
        durationHours: 6,
        baseAmount: 540,
        platformFee: 81,
        taxAmount: 15,
        discountAmount: 0,
        totalAmount: 636,
        ownerEarnings: 459,
        commissionRate: 15,
        status: 'pending_owner',
        paymentStatus: 'verified',
        paymentMethod: 'Simulated UPI',
      },
    ])
    .returning();

  await db.insert(transactions).values([
    {
      bookingId: insertedBookings[0].id,
      userId: driver.id,
      type: 'payment',
      amount: 306,
      currency: 'INR',
      referenceCode: 'TXN-SIM-84920',
      status: 'settled',
      notes: 'Simulated UPI payment verified for PKL-84920',
    },
    {
      bookingId: insertedBookings[0].id,
      userId: owner1.id,
      type: 'payout',
      amount: 221,
      currency: 'INR',
      referenceCode: 'PAY-SIM-84920',
      status: 'settled',
      notes: 'Owner earnings after 15% PARKLY commission',
    },
    {
      bookingId: insertedBookings[1].id,
      userId: driver.id,
      type: 'payment',
      amount: 300,
      currency: 'INR',
      referenceCode: 'TXN-SIM-91204',
      status: 'settled',
      notes: 'Simulated Card payment verified for PKL-91204',
    },
    {
      bookingId: insertedBookings[2].id,
      userId: driver.id,
      type: 'payment',
      amount: 636,
      currency: 'INR',
      referenceCode: 'TXN-SIM-77315',
      status: 'escrow',
      notes: 'Held pending owner acceptance for PKL-77315',
    },
  ]);

  await db.insert(reviews).values([
    {
      listingId: insertedListings[0].id,
      bookingId: insertedBookings[0].id,
      authorId: driver.id,
      rating: 5,
      comment:
        'Super clean driveway just off 100ft Road. Keypad gate opened on first try and the shade pergola kept the car cool.',
    },
    {
      listingId: insertedListings[0].id,
      bookingId: insertedBookings[0].id,
      authorId: owner2.id,
      rating: 5,
      comment: 'Stress-free Indiranagar parking. Much safer than street parking.',
    },
    {
      listingId: insertedListings[1].id,
      bookingId: insertedBookings[1].id,
      authorId: driver.id,
      rating: 5,
      comment: 'Charged my Nexon EV from 35% to 80% while in meetings nearby.',
    },
    {
      listingId: insertedListings[2].id,
      bookingId: insertedBookings[0].id,
      authorId: driver.id,
      rating: 5,
      comment: 'Boom barrier scanned my PARKLY QR code cleanly. Smooth BKC entry.',
    },
    {
      listingId: insertedListings[3].id,
      bookingId: insertedBookings[2].id,
      authorId: driver.id,
      rating: 5,
      comment: 'Watchman was helpful and the canopy shade is great.',
    },
  ]);

  await db.insert(favorites).values([
    { userId: driver.id, listingId: insertedListings[0].id },
    { userId: driver.id, listingId: insertedListings[2].id },
  ]);

  await db.insert(messages).values([
    {
      bookingId: insertedBookings[1].id,
      listingId: insertedListings[1].id,
      senderId: driver.id,
      receiverId: owner1.id,
      content: 'Hi Kavya, arriving around 10:15 AM tomorrow. Is the Type-2 cable attached to the charger?',
    },
    {
      bookingId: insertedBookings[1].id,
      listingId: insertedListings[1].id,
      senderId: owner1.id,
      receiverId: driver.id,
      content: 'Yes Aarav! The 7.4kW wallbox has a tethered Type-2 gun ready at Bay #EV-02.',
    },
  ]);

  await db.insert(notifications).values([
    {
      userId: driver.id,
      title: 'Upcoming booking tomorrow',
      body: 'Your spot at Koramangala Tech Courtyard EV Bay (PKL-91204) is confirmed.',
      type: 'reminder',
      isRead: false,
      linkView: 'bookings',
    },
    {
      userId: driver.id,
      title: 'Referral credit active',
      body: 'You have ₹250 PARKLY wallet credits available for your next reservation.',
      type: 'promo',
      isRead: false,
      linkView: 'account',
    },
    {
      userId: owner1.id,
      title: 'Booking confirmed: PKL-91204',
      body: 'Aarav Mehta booked Koramangala Tech Courtyard EV Bay for 3 hours (₹217 earnings).',
      type: 'booking',
      isRead: false,
      linkView: 'owner',
    },
  ]);

  await db.insert(disputes).values([
    {
      bookingId: insertedBookings[0].id,
      reporterId: driver.id,
      reason: 'Gate keypad delay',
      description: 'Sample demo dispute: Initial keypad code took two attempts before unlocking.',
      status: 'resolved',
      resolutionNotes: 'Owner updated keypad battery and driver received ₹50 goodwill credit.',
    },
  ]);
}
