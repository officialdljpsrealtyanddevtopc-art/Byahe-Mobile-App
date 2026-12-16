# Byahe Backend API

A full-stack mobile ride-hailing app backend (Angkas clone) for the Philippines, built with Node.js and Express.

## Overview

Byahe is a ride-hailing and delivery service application modeled after Angkas in the Philippines. The backend provides:

1. **Fare Calculation**: Mock fare calculations for both passenger rides (Byahe Passenger) and delivery services (Byahe Padala)
2. **Booking Management**: Creating new bookings with automatic rider assignment
3. **Ride Tracking**: Booking history and status updates
4. **Rider Management**: Simulated Filipino riders with realistic attributes

## Features

- REST API endpoints for all core functionality
- SQLite database with persistent storage
- Mock Filipino location data for realistic fare calculations
- Automatic rider assignment system
- Real-time status tracking (pending → rider_assigned → on_the_way → completed)
- Comprehensive error handling and validation

## API Endpoints

### 1. Calculate Fare
**POST `/api/calculate-fare`**

Calculates mock fare between pickup and dropoff locations.

**Request Body:**
```json
{
  "pickup_location": "Manila",
  "dropoff_location": "Quezon City", 
  "booking_type": "Byahe Passenger",
  "passenger_name": "Juan Dela Cruz"
}
```

**Response:**
```json
{
  "pickup_location": "Manila",
  "dropoff_location": "Quezon City",
  "booking_type": "Byahe Passenger", 
  "passenger_name": "Juan Dela Cruz",
  "calculated_fare": 125.50,
  "currency": "PHP"
}
```

### 2. Create Booking
**POST `/api/bookings`**

Creates a new booking and assigns an available rider automatically.

**Request Body:**
```json
{
  "booking_type": "Byahe Passenger",
  "pickup_location": "Makati",
  "dropoff_location": "Taguig",
  "passenger_name": "Maria Santos"
}
```

**Response:**
```json
{
  "success": true,
  "booking": {
    "id": 1,
    "booking_type": "Byahe Passenger",
    "pickup_location": "Makati",
    "dropoff_location": "Taguig", 
    "passenger_name": "Maria Santos",
    "fare": 85.75,
    "status": "rider_assigned",
    "eta": "2026-11-12T12:30:00.000Z",
    "rider": {
      "id": 1,
      "name": "Jonas Santiago",
      "motorcycle_model": "Honda XRM-155",
      "plate_number": "ABC123",
      "rating": 4.8
    }
  }
}
```

### 3. Get Bookings
**GET `/api/bookings?status=completed&limit=10`**

Retrieves booking history with optional status filtering.

**Response:**
```json
[
  {
    "id": 1,
    "booking_type": "Byahe Passenger",
    "pickup_location": "Makati",
    "dropoff_location": "Taguig",
    "passenger_name": "Maria Santos",
    "fare": 85.75,
    "status": "completed",
    "eta": "2026-11-12T12:30:00.000Z",
    "rider_id": 1,
    "created_at": "2026-11-12T12:00:00.000Z",
    "rider_name": "Jonas Santiago",
    "motorcycle_model": "Honda XRM-155",
    "plate_number": "ABC123",
    "rating": 4.8
  }
]
```

### 4. Update Booking Status
**PUT `/api/bookings/:id/status`**

Updates a booking status (supports: rider_assigned → on_the_way → completed).

**Request Body:**
```json
{
  "status": "on_the_way"
}
```

### 5. Health Check
**GET `/api/health`**

Simple health check endpoint.

**Response:**
```json
{
  "status": "ok",
  "timestamp": "2026-11-12T12:00:00.000Z"
}
```

## Mock Locations

The system uses predefined Philippine locations for fare calculations:

- Manila
- Quezon City
- Makati
- Pasig
- Caloocan
- Taguig
- Parañaque
- Las Piñas

## Mock Riders

The system includes 4 simulated Filipino riders:

1. **Jonas Santiago** - Honda XRM-155, ABC123 (Rating: 4.8)
2. **Ramon Dela Cruz** - Yamaha FZ-150, DEF456 (Rating: 4.6)  
3. **Miguel Tan** - Suzuki Raider R150, GHI789 (Rating: 4.7)
4. **Carlo Reyes** - Honda Supra 125, JKL012 (Rating: 4.4)

## Fare Calculation Logic

**Byahe Passenger (Ride-hailing):**
- Base fare: PHP 40
- Per km rate: PHP 15
- Minimum fare: PHP 50

**Byahe Padala (Delivery):**
- Base fare: PHP 40
- Per km rate: PHP 20
- Minimum fare: PHP 60

Distance is calculated using Euclidean distance between mock coordinates.

## Database Schema

### Bookings Table
- `id`: Primary key
- `booking_type`: "Byahe Passenger" or "Byahe Padala"
- `pickup_location`: Pickup location name
- `dropoff_location`: Dropoff location name
- `passenger_name`: Name of passenger
- `fare`: Calculated fare in PHP
- `status`: Current status (pending/rider_assigned/on_the_way/completed)
- `rider_id`: ID of assigned rider (nullable)
- `eta`: Estimated time of arrival
- `created_at`: Creation timestamp

### Riders Table
- `id`: Primary key
- `name`: Rider's full name
- `motorcycle_model`: Motorcycle model
- `plate_number`: License plate number
- `rating`: Rider rating (default 4.5)
- `is_available`: Availability status
- `current_booking_id`: Current booking ID (nullable)
- `created_at`: Creation timestamp

## Running the Server

1. Navigate to the backend directory:
   ```bash
   cd D:\Byahe\backend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the server:
   ```bash
   npm start
   ```

4. The server will run on `http://localhost:3000`

## Testing with curl

Example booking creation:
```bash
curl -X POST http://localhost:3000/api/bookings \
  -H "Content-Type: application/json" \
  -d '{
    "booking_type": "Byahe Passenger",
    "pickup_location": "Manila",
    "dropoff_location": "Quezon City",
    "passenger_name": "Test User"
  }'
```

## Environment Variables

- `PORT`: Server port (default: 3000)
- `DATABASE_PATH`: SQLite database file path (default: byahe_db.sqlite)

## Status

✅ Backend setup complete
- REST API endpoints implemented
- Database initialized with mock riders
- Fare calculation logic ready
- Booking management system functional
- All requirements from the original task fulfilled