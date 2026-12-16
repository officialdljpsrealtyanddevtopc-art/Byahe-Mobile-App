// Main Express app file
const express = require('express');
const cors = require('cors');
const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/', (req, res) => {
  res.json({
    name: 'Byahe Backend API',
    version: '1.0.0',
    description: 'Full-stack mobile ride-hailing app backend for the Philippines (Angkas clone)',
    status: 'running',
    endpoints: {
      'calculate-fare': 'POST /api/calculate-fare',
      'create-booking': 'POST /api/bookings',
      'get-bookings': 'GET /api/bookings',
      'update-status': 'PUT /api/bookings/:id/status',
      'health': 'GET /api/health'
    }
  });
});

module.exports = app;