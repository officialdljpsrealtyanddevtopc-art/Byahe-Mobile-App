import AsyncStorage from '@react-native-async-storage/async-storage';

// Auto-detected local IP (run `ipconfig` on Windows to verify)
const LOCAL_IP = '192.168.1.8';
const PORT = 3000;
const BASE_URL = `http://${LOCAL_IP}:${PORT}/api`;

const STORAGE_KEYS = {
  RIDERS: '@byahe_riders',
  BOOKINGS: '@byahe_bookings',
};

// --- Helper for Storage ---
const saveToStorage = async (key, data) => {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(data));
  } catch (e) {
    console.error('Storage error:', e);
  }
};

const getFromStorage = async (key, defaultValue = []) => {
  try {
    const val = await AsyncStorage.getItem(key);
    return val ? JSON.parse(val) : defaultValue;
  } catch (e) {
    return defaultValue;
  }
};

// --- Mock Initial Data ---
const MOCK_RIDERS = [
  { id: 1, name: 'Juan Dela Cruz', phone: '09171234567', motorcycleModel: 'Honda TMX 155', plateNumber: 'ABC-1234', rating: 4.9, totalTrips: 342, avatarColor: '#E91E63' },
  { id: 2, name: 'Maria Santos', phone: '09181234567', motorcycleModel: 'Yamaha NMAX 155', plateNumber: 'XYZ-5678', rating: 4.8, totalTrips: 287, avatarColor: '#3F51B5' },
  { id: 3, name: 'Jose Rizal', phone: '09191234567', motorcycleModel: 'Honda Click 125i', plateNumber: 'DEF-9012', rating: 4.7, totalTrips: 198, avatarColor: '#4CAF50' },
  { id: 4, name: 'Ana Garcia', phone: '09201234567', motorcycleModel: 'Suzuki Raider R150', plateNumber: 'GHI-3456', rating: 4.9, totalTrips: 421, avatarColor: '#FF9800' }
];

/**
 * Search locations using OpenStreetMap Nominatim API (Philippines-bounded)
 */
export async function searchLocations(query) {
  if (!query || query.length < 2) return [];
  const params = new URLSearchParams({
    q: query,
    format: 'json',
    limit: '10',
    countrycodes: 'ph',
    addressdetails: '1',
    viewbox: '116,21,127,4',
    bounded: '1',
  });

  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, {
      headers: { 'User-Agent': 'Byahe/1.0' },
    });
    if (!res.ok) throw new Error('Search failed');
    const data = await res.json();
    return data.map(item => ({
      placeId: item.place_id,
      displayName: item.display_name,
      lat: parseFloat(item.lat),
      lng: parseFloat(item.lon),
      address: item.address,
    }));
  } catch (e) {
    console.error('Location search failed:', e);
    return [];
  }
}

export async function reverseGeocode(lat, lng) {
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&addressdetails=1`, {
      headers: { 'User-Agent': 'Byahe/1.0' },
    });
    if (!res.ok) throw new Error('Reverse geocode failed');
    return await res.json();
  } catch (e) {
    return null;
  }
}

// --- API with AsyncStorage Fallback ---

export async function getRiders() {
  try {
    const res = await fetch(`${BASE_URL}/riders`);
    if (res.ok) {
      const data = await res.json();
      await saveToStorage(STORAGE_KEYS.RIDERS, data);
      return data;
    }
  } catch (e) {}
  return await getFromStorage(STORAGE_KEYS.RIDERS, MOCK_RIDERS);
}

export async function createRider(riderData) {
  try {
    const res = await fetch(`${BASE_URL}/riders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(riderData),
    });
    if (res.ok) return res.json();
  } catch (e) {}
  const riders = await getFromStorage(STORAGE_KEYS.RIDERS, MOCK_RIDERS);
  const newRider = { ...riderData, id: Date.now(), avatarColor: '#00A8E8' };
  await saveToStorage(STORAGE_KEYS.RIDERS, [newRider, ...riders]);
  return newRider;
}

export async function deleteRider(id) {
  try {
    const res = await fetch(`${BASE_URL}/riders/${id}`, { method: 'DELETE' });
    if (res.ok) return res.json();
  } catch (e) {}
  const riders = await getFromStorage(STORAGE_KEYS.RIDERS, MOCK_RIDERS);
  const filtered = riders.filter(r => r.id !== id);
  await saveToStorage(STORAGE_KEYS.RIDERS, filtered);
  return { id };
}

export async function calculateFare(serviceType, pickupCoords, dropoffCoords) {
  try {
    const res = await fetch(`${BASE_URL}/fare`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pickupCoords, dropoffCoords }),
    });
    if (res.ok) return res.json();
  } catch (e) {}
  
  // Fallback calculation
  const toRad = (x) => (x * Math.PI) / 180;
  const dist = 6371 * 2 * Math.atan2(
    Math.sqrt(Math.sin(toRad(dropoffCoords.lat - pickupCoords.lat) / 2) ** 2 + Math.cos(toRad(pickupCoords.lat)) * Math.cos(toRad(dropoffCoords.lat)) * Math.sin(toRad(dropoffCoords.lng - pickupCoords.lng) / 2) ** 2),
    Math.sqrt(1 - (Math.sin(toRad(dropoffCoords.lat - pickupCoords.lat) / 2) ** 2 + Math.cos(toRad(pickupCoords.lat)) * Math.cos(toRad(dropoffCoords.lat)) * Math.sin(toRad(dropoffCoords.lng - pickupCoords.lng) / 2) ** 2))
  );
  const base = serviceType === 'passenger' ? 50 : 60;
  const rate = serviceType === 'passenger' ? 10 : 12;
  const fare = base + (Math.max(0, dist - (serviceType === 'passenger' ? 2 : 0)) * rate);
  
  return {
    distanceKm: dist,
    etaMinutes: Math.max(3, Math.ceil(dist * 3)),
    fares: { passenger: fare, padala: fare }
  };
}

export async function createBooking(data) {
  try {
    const res = await fetch(`${BASE_URL}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (res.ok) return res.json();
  } catch (e) {}
  
  const riders = await getFromStorage(STORAGE_KEYS.RIDERS, MOCK_RIDERS);
  const bookings = await getFromStorage(STORAGE_KEYS.BOOKINGS, []);
  const booking = {
    ...data,
    id: Date.now(),
    rider: riders[Math.floor(Math.random() * riders.length)],
    status: 'searching',
    createdAt: new Date().toISOString(),
    fare: data.serviceType === 'passenger' ? 75 : 90 // Approx fallback
  };
  await saveToStorage(STORAGE_KEYS.BOOKINGS, [booking, ...bookings]);
  return booking;
}

export async function getBookings() {
  try {
    const res = await fetch(`${BASE_URL}/bookings`);
    if (res.ok) {
      const data = await res.json();
      await saveToStorage(STORAGE_KEYS.BOOKINGS, data);
      return data;
    }
  } catch (e) {}
  return await getFromStorage(STORAGE_KEYS.BOOKINGS, []);
}

export async function updateBookingStatus(id, status) {
  try {
    const res = await fetch(`${BASE_URL}/bookings/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) return res.json();
  } catch (e) {}
  const bookings = await getFromStorage(STORAGE_KEYS.BOOKINGS, []);
  const idx = bookings.findIndex(b => b.id === id);
  if (idx !== -1) {
    bookings[idx].status = status;
    await saveToStorage(STORAGE_KEYS.BOOKINGS, bookings);
    return bookings[idx];
  }
  throw new Error('Booking not found');
}

export async function rateBooking(id, rating, feedback) {
  try {
    const res = await fetch(`${BASE_URL}/bookings/${id}/rate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rating, feedback }),
    });
    if (res.ok) return res.json();
  } catch (e) {}
  return { success: true };
}

export { BASE_URL, LOCAL_IP, PORT };
