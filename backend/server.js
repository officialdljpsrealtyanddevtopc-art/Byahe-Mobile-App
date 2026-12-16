const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// In-memory JSON storage
const bookings = [];
const riders = [];

// Filipino rider names for simulation
const filipinoRiderNames = [
  'Juan Dela Cruz',
  'Maria Santos',
  'Jose Rizal',
  'Ana Garcia',
  'Miguel Reyes',
  'Sofia Martinez',
  'Carlos Lopez',
  'Isabel Gonzalez',
  'Rafael Torres',
  'Lorna Flores'
];

// Motorcycle models popular in Philippines
const motorcycleModels = [
  'Honda TMX 155',
  'Honda Click 125i',
  'Yamaha Mio 125',
  'Yamaha NMAX 155',
  'Suzuki Raider R150',
  'Honda Beat 110',
  'Yamaha Aerox 155',
  'Kawasaki Barako 175',
  'Honda PCX 160',
  'Yamaha XMAX 250'
];

// Avatar colors for riders
const avatarColors = [
  '#E91E63', '#9C27B0', '#673AB7', '#3F51B5',
  '#2196F3', '#03A9F4', '#00BCD4', '#009688',
  '#4CAF50', '#8BC34A', '#CDDC39', '#FFC107',
  '#FF9800', '#FF5722', '#795548', '#607D8B'
];

// Generate random Philippine plate number (format: AAA-1234)
function generatePlateNumber() {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const numbers = '0123456789';
  
  let plate = '';
  for (let i = 0; i < 3; i++) {
    plate += letters.charAt(Math.floor(Math.random() * letters.length));
  }
  plate += '-';
  for (let i = 0; i < 4; i++) {
    plate += numbers.charAt(Math.floor(Math.random() * numbers.length));
  }
  return plate;
}

// Generate random rating (4.0 - 5.0)
function generateRating() {
  return (Math.random() * 1.0 + 4.0).toFixed(1);
}

// Haversine formula to calculate distance between two coordinates in kilometers
function calculateDistance(pickupCoords, dropoffCoords) {
  const R = 6371; // Earth's radius in km
  const lat1 = pickupCoords.lat * Math.PI / 180;
  const lat2 = dropoffCoords.lat * Math.PI / 180;
  const deltaLat = (dropoffCoords.lat - pickupCoords.lat) * Math.PI / 180;
  const deltaLng = (dropoffCoords.lng - pickupCoords.lng) * Math.PI / 180;

  const a = Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) *
    Math.sin(deltaLng / 2) * Math.sin(deltaLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(R * c * 100) / 100; // Round to 2 decimal places
}

// Estimate ETA based on distance (average 30 km/h in city traffic)
function estimateETA(distanceKm) {
  const avgSpeedKmh = 30;
  const durationHours = distanceKm / avgSpeedKmh;
  const durationMin = Math.ceil(durationHours * 60);
  return Math.max(durationMin, 3); // Minimum 3 minutes
}

// Create a full rider object
function createRider(id, overrides = {}) {
  return {
    id,
    name: overrides.name || filipinoRiderNames[Math.floor(Math.random() * filipinoRiderNames.length)],
    phone: overrides.phone || `09${Math.floor(100000000 + Math.random() * 900000000)}`,
    motorcycleModel: overrides.motorcycleModel || motorcycleModels[Math.floor(Math.random() * motorcycleModels.length)],
    plateNumber: overrides.plateNumber || generatePlateNumber(),
    rating: overrides.rating !== undefined ? overrides.rating : parseFloat(generateRating()),
    totalTrips: overrides.totalTrips || Math.floor(Math.random() * 500) + 50,
    avatarColor: overrides.avatarColor || avatarColors[Math.floor(Math.random() * avatarColors.length)]
  };
}

// Initialize 4 pre-populated realistic riders
function initializeRiders() {
  const initialRiders = [
    createRider(1, { name: 'Juan Dela Cruz', phone: '09171234567', motorcycleModel: 'Honda TMX 155', plateNumber: 'ABC-1234', rating: 4.9, totalTrips: 342, avatarColor: '#E91E63' }),
    createRider(2, { name: 'Maria Santos', phone: '09181234567', motorcycleModel: 'Yamaha NMAX 155', plateNumber: 'XYZ-5678', rating: 4.8, totalTrips: 287, avatarColor: '#3F51B5' }),
    createRider(3, { name: 'Jose Rizal', phone: '09191234567', motorcycleModel: 'Honda Click 125i', plateNumber: 'DEF-9012', rating: 4.7, totalTrips: 198, avatarColor: '#4CAF50' }),
    createRider(4, { name: 'Ana Garcia', phone: '09201234567', motorcycleModel: 'Suzuki Raider R150', plateNumber: 'GHI-3456', rating: 4.9, totalTrips: 421, avatarColor: '#FF9800' })
  ];
  riders.push(...initialRiders);
}

// Fare calculations
function calculatePassengerFare(distanceKm) {
  const baseFare = 50; // ₱50 for first 2km
  const firstKmThreshold = 2;
  const perKmRate = 10;
  const distanceFare = distanceKm <= firstKmThreshold ? 0 : (distanceKm - firstKmThreshold) * perKmRate;
  return Math.round((baseFare + distanceFare) * 100) / 100;
}

function calculatePadalaFare(distanceKm) {
  const baseFare = 60; // ₱60 base
  const perKmRate = 12; // ₱12/km
  return Math.round((baseFare + (distanceKm * perKmRate)) * 100) / 100;
}

// Update rider's average rating
function updateRiderRating(riderId, newRating) {
  const rider = riders.find(r => r.id === riderId);
  if (!rider) return;
  const totalRatingPoints = rider.rating * rider.totalTrips;
  rider.totalTrips += 1;
  rider.rating = Math.round(((totalRatingPoints + newRating) / rider.totalTrips) * 10) / 10;
}

// --- API Endpoints ---

// GET /api/health
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Riders Endpoints
app.get('/api/riders', (req, res) => {
  res.json(riders);
});

app.post('/api/riders', (req, res) => {
  const newId = riders.length > 0 ? Math.max(...riders.map(r => r.id)) + 1 : 1;
  const newRider = createRider(newId, req.body);
  riders.push(newRider);
  res.status(201).json(newRider);
});

app.delete('/api/riders/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const index = riders.findIndex(r => r.id === id);
  if (index === -1) return res.status(404).json({ error: 'Rider not found' });
  const deleted = riders.splice(index, 1)[0];
  res.json(deleted);
});

// Fare Calculation Endpoint
app.post('/api/fare', (req, res) => {
  const { pickupCoords, dropoffCoords } = req.body;
  if (!pickupCoords || !dropoffCoords) return res.status(400).json({ error: 'pickupCoords and dropoffCoords required' });

  const distanceKm = calculateDistance(pickupCoords, dropoffCoords);
  const etaMinutes = estimateETA(distanceKm);

  res.json({
    distanceKm,
    etaMinutes,
    fares: {
      passenger: calculatePassengerFare(distanceKm),
      padala: calculatePadalaFare(distanceKm)
    }
  });
});

// Bookings Endpoints
app.get('/api/bookings', (req, res) => {
  res.json(bookings);
});

app.post('/api/bookings', (req, res) => {
  const { serviceType, pickup, dropoff, pickupCoords, dropoffCoords } = req.body;
  if (!serviceType || !pickup || !dropoff || !pickupCoords || !dropoffCoords) {
    return res.status(400).json({ error: 'Missing required booking fields' });
  }

  const distanceKm = calculateDistance(pickupCoords, dropoffCoords);
  const fare = serviceType === 'passenger' ? calculatePassengerFare(distanceKm) : calculatePadalaFare(distanceKm);
  const rider = riders[Math.floor(Math.random() * riders.length)];

  const booking = {
    id: bookings.length + 1,
    serviceType,
    pickup,
    dropoff,
    pickupCoords,
    dropoffCoords,
    distanceKm,
    fare,
    rider,
    status: 'searching',
    createdAt: new Date().toISOString()
  };

  bookings.push(booking);
  res.status(201).json(booking);
});

app.patch('/api/bookings/:id/status', (req, res) => {
  const { status } = req.body;
  const booking = bookings.find(b => b.id === parseInt(req.params.id));
  if (!booking) return res.status(404).json({ error: 'Booking not found' });
  
  booking.status = status;
  booking.updatedAt = new Date().toISOString();
  res.json(booking);
});

app.post('/api/bookings/:id/rate', (req, res) => {
  const { rating } = req.body;
  const booking = bookings.find(b => b.id === parseInt(req.params.id));
  if (!booking) return res.status(404).json({ error: 'Booking not found' });
  if (rating < 1 || rating > 5) return res.status(400).json({ error: 'Rating must be 1-5' });

  updateRiderRating(booking.rider.id, rating);
  booking.rating = rating;
  res.json({ message: 'Rating submitted', booking });
});

// Initialize and Start
initializeRiders();
app.listen(PORT, () => {
  console.log(`🚀 Byahe API server running on http://localhost:${PORT}`);
});
