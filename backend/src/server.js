"use strict";
require('dotenv').config();
const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const app = express();
const PORT = process.env.PORT || 3000;
const DB_PATH = process.env.DATABASE_PATH || 'byahe_db.sqlite';

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const db = new sqlite3.Database(DB_PATH);

// Initialize database tables
db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_type TEXT NOT NULL,
      pickup_location TEXT NOT NULL,
      dropoff_location TEXT NOT NULL,
      passenger_name TEXT NOT NULL,
      fare REAL NOT NULL,
      status TEXT DEFAULT 'pending',
      rider_id INTEGER,
      eta TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS riders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      motorcycle_model TEXT NOT NULL,
      plate_number TEXT NOT NULL,
      rating REAL DEFAULT 4.5,
      is_available BOOLEAN DEFAULT true,
      current_booking_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Initialize with some mock riders
  const riders = [
    { name: 'Jonas Santiago', model: 'Honda XRM-155', plate: 'ABC123', rating: 4.8 },
    { name: 'Ramon Dela Cruz', model: 'Yamaha FZ-150', plate: 'DEF456', rating: 4.6 },
    { name: 'Miguel Tan', model: 'Suzuki Raider R150', plate: 'GHI789', rating: 4.7 },
    { name: 'Carlo Reyes', model: 'Honda Supra 125', plate: 'JKL012', rating: 4.4 }
  ];

  riders.forEach(rider => {
    db.run(
      'INSERT INTO riders (name, motorcycle_model, plate_number, rating, is_available) VALUES (?, ?, ?, ?, ?)',
      [rider.name, rider.model, rider.plate, rider.rating, true]
    );
  });
});

// Mock location coordinates for simple fare calculation
const locationCoordinates = {
  'Manila': { lat: 14.5995, lng: 120.9842 },
  'Quezon City': { lat: 14.6760, lng: 121.0437 },
  'Makati': { lat: 14.5548, lng: 121.0244 },
  'Pasig': { lat: 14.5833, lng: 121.1167 },
  'Caloocan': { lat: 14.6510, lng: 120.9826 },
  'Taguig': { lat: 14.5516, lng: 121.0486 },
  'Parañaque': { lat: 14.4863, lng: 121.0234 },
  'Las Piñas': { lat: 14.4573, lng: 121.0165 }
};

function calculateDistance(loc1, loc2) {
  const coord1 = locationCoordinates[loc1];
  const coord2 = locationCoordinates[loc2];
  if (!coord1 || !coord2) return 5; // Default distance if locations not found

  const latDiff = Math.abs(coord1.lat - coord2.lat);
  const lngDiff = Math.abs(coord1.lng - coord2.lng);
  return Math.sqrt(latDiff * latDiff + lngDiff * lngDiff) * 100; // Mock distance in km
}

function calculateFare(pickup, dropoff, bookingType) {
  const distance = calculateDistance(pickup, dropoff);
  let baseFare = 40; // Base fare in PHP
  let perKmRate = bookingType === 'Byahe Passenger' ? 15 : 20; // Padala has higher delivery rate
  let minimumFare = bookingType === 'Byahe Passenger' ? 50 : 60;

  let fare = baseFare + (distance * perKmRate);
  return Math.max(fare, minimumFare);
}

function generateMockETA() {
  const now = new Date();
  const minutesToAdd = Math.floor(Math.random() * 15) + 5; // 5-20 minutes
  now.setMinutes(now.getMinutes() + minutesToAdd);
  return now.toISOString();
}

function getRandomAvailableRider() {
  return new Promise((resolve, reject) => {
    db.get('SELECT * FROM riders WHERE is_available = 1 ORDER BY RANDOM() LIMIT 1', (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

// API Endpoints

// 1. Calculate mock fare
app.post('/api/calculate-fare', (req, res) => {
  try {
    const { pickup_location, dropoff_location, booking_type, passenger_name } = req.body;

    if (!pickup_location || !dropoff_location || !booking_type || !passenger_name) {
      return res.status(400).json({
        error: 'Missing required fields: pickup_location, dropoff_location, booking_type, passenger_name'
      });
    }

    if (!['Byahe Passenger', 'Byahe Padala'].includes(booking_type)) {
      return res.status(400).json({ error: 'Invalid booking type' });
    }

    const fare = calculateFare(pickup_location, dropoff_location, booking_type);

    res.json({
      pickup_location,
      dropoff_location,
      booking_type,
      passenger_name,
      calculated_fare: Math.round(fare * 100) / 100,
      currency: 'PHP'
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 2. Create a new booking and assign rider
app.post('/api/bookings', async (req, res) => {
  try {
    const { booking_type, pickup_location, dropoff_location, passenger_name } = req.body;

    if (!booking_type || !pickup_location || !dropoff_location || !passenger_name) {
      return res.status(400).json({ error: 'Missing required booking fields' });
    }

    const fare = calculateFare(pickup_location, dropoff_location, booking_type);
    const eta = generateMockETA();

    // Get an available rider
    const rider = await getRandomAvailableRider();
    if (!rider) {
      return res.status(400).json({ error: 'No available riders' });
    }

    // Mark rider as unavailable and set current booking
    db.run(
      'UPDATE riders SET is_available = 0, current_booking_id = ? WHERE id = ?',
      [rider.id, rider.id]
    );

    // Create booking
    db.run(
      `INSERT INTO bookings (booking_type, pickup_location, dropoff_location, passenger_name, fare, status, rider_id, eta)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [booking_type, pickup_location, dropoff_location, passenger_name, fare, 'rider_assigned', rider.id, eta],
      function(err) {
        if (err) {
          res.status(500).json({ error: err.message });
        } else {
          const bookingId = this.lastID;

          // Get the created booking with rider info
          db.get(
            `SELECT b.*, r.name as rider_name, r.motorcycle_model, r.plate_number, r.rating
             FROM bookings b LEFT JOIN riders r ON b.rider_id = r.id
             WHERE b.id = ?`,
            [bookingId],
            (err, booking) => {
              if (err) {
                res.status(500).json({ error: err.message });
              } else {
                res.status(201).json({
                  success: true,
                  booking: {
                    id: booking.id,
                    booking_type: booking.booking_type,
                    pickup_location: booking.pickup_location,
                    dropoff_location: booking.dropoff_location,
                    passenger_name: booking.passenger_name,
                    fare: booking.fare,
                    status: booking.status,
                    eta: booking.eta,
                    rider: booking.rider_name ? {
                      id: rider.id,
                      name: booking.rider_name,
                      motorcycle_model: booking.motorcycle_model,
                      plate_number: booking.plate_number,
                      rating: booking.rating
                    } : null
                  }
                });
              }
            }
          );
        }
      }
    );
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 3. Get booking history
app.get('/api/bookings', (req, res) => {
  try {
    const { status, limit = 50 } = req.query;

    let query = `SELECT b.*, r.name as rider_name, r.motorcycle_model, r.plate_number, r.rating
                 FROM bookings b LEFT JOIN riders r ON b.rider_id = r.id
                 ORDER BY b.created_at DESC LIMIT ?`;

    const params = [parseInt(limit)];

    if (status) {
      query = query.replace('ORDER BY', 'WHERE status = ? ORDER BY');
      params.unshift(status);
    }

    db.all(query, params, (err, bookings) => {
      if (err) {
        res.status(500).json({ error: err.message });
      } else {
        res.json(bookings);
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 4. Update booking status
app.put('/api/bookings/:id/status', (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['rider_assigned', 'on_the_way', 'completed'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const validStatusTransitions = {
      'rider_assigned': ['on_the_way'],
      'on_the_way': ['completed'],
      'completed': []
    };

    // Get current booking to check valid transitions
    db.get('SELECT status, rider_id FROM bookings WHERE id = ?', [id], (err, booking) => {
      if (err) {
        res.status(500).json({ error: err.message });
      } else if (!booking) {
        res.status(404).json({ error: 'Booking not found' });
      } else {
        const currentStatus = booking.status;
        if (!validStatusTransitions[currentStatus].includes(status)) {
          return res.status(400).json({
            error: `Cannot transition from ${currentStatus} to ${status}`
          });
        }

        const updates = { status };

        if (status === 'completed') {
          updates.rider_id = null;
          db.run('UPDATE riders SET is_available = 1, current_booking_id = NULL WHERE id = ?', [booking.rider_id]);
        }

        const setClause = Object.keys(updates).map(key => `${key} = ?`).join(', ');
        const values = Object.values(updates);

        db.run(
          `UPDATE bookings SET ${setClause} WHERE id = ?`,
          [...values, id],
          function(err) {
            if (err) {
              res.status(500).json({ error: err.message });
            } else {
              db.get(
                `SELECT b.*, r.name as rider_name, r.motorcycle_model, r.plate_number, r.rating
                 FROM bookings b LEFT JOIN riders r ON b.rider_id = r.id
                 WHERE b.id = ?`,
                [id],
                (err, booking) => {
                  if (err) {
                    res.status(500).json({ error: err.message });
                  } else {
                    res.json(booking);
                  }
                }
              );
            }
          }
        );
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`Byahe backend server running on port ${PORT}`);
});

process.on('SIGINT', () => {
  console.log('Shutting down server');
  db.close(() => {
    console.log('Database connection closed');
    process.exit(0);
  });
});