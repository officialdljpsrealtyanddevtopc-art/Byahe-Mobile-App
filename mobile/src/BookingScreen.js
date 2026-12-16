import React, { useState, useEffect, useRef, useMemo } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, ScrollView, ActivityIndicator, Dimensions, Platform, Modal, SafeAreaView, Animated } from 'react-native';
import OsmMapView from './OsmMapView';
import { MapPin, Navigation, Package, User, ChevronDown, ChevronUp, Info, ArrowRight, Loader2, Bike, ShieldCheck, Star, Phone, MessageCircle, CheckCircle2 } from 'lucide-react-native';
import Toast from 'react-native-toast-message';
import { calculateFare, createBooking } from './api';
import LocationPickerModal from './LocationPickerModal';

const { width, height } = Dimensions.get('window');

const COLORS = {
  primary: '#f3a304',
  secondary: '#584630',
  background: '#FFFFFF',
  surface: '#FFF8EB',
  text: '#584630',
  textSecondary: '#787878',
  border: '#9e9e9e',
  success: '#10B981',
  error: '#EF4444',
  warning: '#a57105',
};

const DEFAULT_REGION = {
  latitude: 14.5995,
  longitude: 120.9842,
  latitudeDelta: 0.1,
  longitudeDelta: 0.1,
};

function RadarPulse({ delay = 0 }) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(anim, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: true,
        }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [anim, delay]);

  const scale = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 3.5],
  });

  const opacity = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.7, 0],
  });

  return (
    <Animated.View
      style={[
        styles.radarPulse,
        {
          transform: [{ scale }],
          opacity,
        },
      ]}
    />
  );
}

function haversineDistance(coords1, coords2) {
  const toRad = (x) => (x * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(coords2.lat - coords1.lat);
  const dLon = toRad(coords2.lng - coords1.lng);
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(coords1.lat)) * Math.cos(toRad(coords2.lat)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export default function BookingScreen() {
  const [pickup, setPickup] = useState(null);
  const [dropoff, setDropoff] = useState(null);
  const [serviceType, setServiceType] = useState('passenger'); // 'passenger' | 'padala'
  const [fareData, setFareData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showFareBreakdown, setShowFareBreakdown] = useState(false);

  // Booking Flow States
  const [bookingState, setBookingState] = useState('idle'); // 'idle' | 'processing' | 'radar' | 'matched'
  const [matchedBooking, setMatchedBooking] = useState(null);
  
  const [modalVisible, setModalVisible] = useState(false);
  const [modalMode, setModalMode] = useState('pickup');

  useEffect(() => {
    if (pickup && dropoff) {
      updateFare();
    }
  }, [pickup, dropoff]);

  const updateFare = async () => {
    setLoading(true);
    try {
      const data = await calculateFare(serviceType, pickup, dropoff);
      setFareData(data);
    } catch (e) {
      const dist = haversineDistance(pickup, dropoff);
      const base = serviceType === 'passenger' ? 50 : 60;
      const rate = serviceType === 'passenger' ? 10 : 12;
      const total = base + (Math.max(0, dist - (serviceType === 'passenger' ? 2 : 0)) * rate);
      
      const fallbackData = {
        distanceKm: dist,
        etaMinutes: Math.max(3, Math.ceil(dist * 3)),
        fares: {
          passenger: serviceType === 'passenger' ? total : base + (Math.max(0, dist - 2) * 10),
          padala: serviceType === 'padala' ? total : base + (dist * 12)
        }
      };
      setFareData(fallbackData);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenPicker = (mode) => {
    setModalMode(mode);
    setModalVisible(true);
  };

  const handleSelectLocation = (loc) => {
    if (modalMode === 'pickup') {
      setPickup(loc);
      Toast.show({ type: 'success', text1: '📍 Pickup Point Set', text2: loc.name });
    } else {
      setDropoff(loc);
      Toast.show({ type: 'success', text1: '🎯 Destination Set', text2: loc.name });
    }
  };

  const handleBook = async () => {
    if (!pickup || !dropoff) {
      Toast.show({ type: 'error', text1: 'Missing Location', text2: 'Please select pickup and drop-off points' });
      return;
    }

    // Step 1: Processing Booking inside button for 1.2s
    setBookingState('processing');

    setTimeout(async () => {
      // Step 2: Radar pulse screen for 2.5s
      setBookingState('radar');
      Toast.show({ type: 'info', text1: 'Finding your Byahe rider...', text2: 'Scanning nearby partners' });

      setTimeout(async () => {
        // Step 3: Reveal matched rider card
        try {
          const result = await createBooking({
            serviceType,
            pickup: pickup.name,
            dropoff: dropoff.name,
            pickupCoords: pickup,
            dropoffCoords: dropoff,
          });
          setMatchedBooking(result);
          setBookingState('matched');
          Toast.show({
            type: 'success',
            text1: `🏍️ Rider Matched! Kuya ${result.rider.name} is gearing up`,
            text2: `${result.rider.motorcycleModel} (${result.rider.plateNumber})`,
            visibilityTime: 6000,
          });
        } catch (e) {
          // Fallback mock result if backend fails
          const mockResult = {
            id: Date.now(),
            serviceType,
            pickup: pickup.name,
            dropoff: dropoff.name,
            pickupCoords: pickup,
            dropoffCoords: dropoff,
            fare: currentFare,
            rider: {
              name: 'Kuya Ronald',
              phone: '09179876543',
              motorcycleModel: 'Yamaha NMAX 155',
              plateNumber: 'XYZ-7890',
              rating: 4.95,
              totalTrips: 412,
              avatarColor: '#f3a304'
            }
          };
          setMatchedBooking(mockResult);
          setBookingState('matched');
          Toast.show({
            type: 'success',
            text1: `🏍️ Rider Matched! Kuya Ronald is gearing up`,
            text2: `Yamaha NMAX 155 (XYZ-7890)`,
            visibilityTime: 6000,
          });
        }
      }, 2500);
    }, 1200);
  };

  const currentFare = useMemo(() => {
    if (!fareData) return 0;
    return serviceType === 'passenger' ? fareData.fares.passenger : fareData.fares.padala;
  }, [fareData, serviceType]);

  const mapRegion = useMemo(() => {
    if (pickup) {
      return {
        latitude: pickup.lat,
        longitude: pickup.lng,
        latitudeDelta: 0.05,
        longitudeDelta: 0.05,
      };
    }
    return DEFAULT_REGION;
  }, [pickup]);

  return (
    <SafeAreaView style={styles.container}>
      {/* Top Header Bar */}
      <View style={styles.headerBar}>
        <View style={styles.headerBrand}>
          <View style={styles.headerIconBox}>
            <Bike size={20} color="#FFF" />
          </View>
          <View>
            <Text style={styles.headerTitle}>BYAHE</Text>
            <Text style={styles.headerSubtitle}>MC Taxi & Padala</Text>
          </View>
        </View>
        <View style={styles.secureBadge}>
          <ShieldCheck size={16} color={COLORS.success} />
          <Text style={styles.secureText}>Verified</Text>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Upper Map Area using OsmMapView with explicit height */}
        <View style={styles.mapContainer}>
          <OsmMapView
            style={styles.map}
            region={mapRegion}
            pickup={pickup}
            dropoff={dropoff}
            height={260}
          />
        </View>

        {/* Location Selectors Card */}
        <View style={styles.locationCard}>
          <TouchableOpacity 
            style={styles.locationItem} 
            onPress={() => handleOpenPicker('pickup')}
          >
            <View style={[styles.dot, { backgroundColor: COLORS.primary }]} />
            <View style={styles.locationTextContainer}>
              <Text style={styles.locationLabel}>Pickup Point</Text>
              <Text style={[styles.locationName, !pickup && styles.placeholder]} numberOfLines={1}>
                {pickup ? pickup.name : 'Tap to select pickup location'}
              </Text>
            </View>
            <ChevronDown size={20} color={COLORS.textSecondary} />
          </TouchableOpacity>

          <View style={styles.connector} />

          <TouchableOpacity 
            style={styles.locationItem} 
            onPress={() => handleOpenPicker('dropoff')}
          >
            <View style={[styles.dot, { backgroundColor: COLORS.success }]} />
            <View style={styles.locationTextContainer}>
              <Text style={styles.locationLabel}>Drop-off Destination</Text>
              <Text style={[styles.locationName, !dropoff && styles.placeholder]} numberOfLines={1}>
                {dropoff ? dropoff.name : 'Tap to select destination'}
              </Text>
            </View>
            <ChevronDown size={20} color={COLORS.textSecondary} />
          </TouchableOpacity>
        </View>

        {/* Service Selection */}
        <View style={styles.serviceRow}>
          <TouchableOpacity 
            style={[styles.serviceCard, serviceType === 'passenger' && styles.activeService]} 
            onPress={() => {
              setServiceType('passenger');
              Toast.show({ type: 'info', text1: 'MC Taxi Selected', text2: 'Fast passenger transport' });
            }}
          >
            <View style={[styles.iconBox, serviceType === 'passenger' && styles.activeIconBox]}>
              <User color={serviceType === 'passenger' ? '#FFF' : COLORS.textSecondary} size={24} />
            </View>
            <Text style={[styles.serviceName, serviceType === 'passenger' && styles.activeServiceText]}>MC Taxi</Text>
            <Text style={styles.serviceSub}>1-2 pass.</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.serviceCard, serviceType === 'padala' && styles.activeService]} 
            onPress={() => {
              setServiceType('padala');
              Toast.show({ type: 'info', text1: 'Padala Selected', text2: 'Express parcel delivery' });
            }}
          >
            <View style={[styles.iconBox, serviceType === 'padala' && styles.activeIconBox]}>
              <Package color={serviceType === 'padala' ? '#FFF' : COLORS.textSecondary} size={24} />
            </View>
            <Text style={[styles.serviceName, serviceType === 'padala' && styles.activeServiceText]}>Padala</Text>
            <Text style={styles.serviceSub}>Instant delivery</Text>
          </TouchableOpacity>
        </View>

        {/* Fare Summary */}
        {loading ? (
          <View style={styles.skeletonContainer}>
            <ActivityIndicator size="small" color={COLORS.primary} />
            <Text style={styles.loadingText}>Computing optimal route & fare...</Text>
          </View>
        ) : fareData ? (
          <View style={styles.fareContainer}>
            <View style={styles.fareMain}>
              <View>
                <Text style={styles.distanceText}>{fareData.distanceKm.toFixed(1)} km • ~{fareData.etaMinutes} mins ETA</Text>
                <TouchableOpacity 
                  style={styles.breakdownToggle}
                  onPress={() => setShowFareBreakdown(!showFareBreakdown)}
                >
                  <Text style={styles.breakdownText}>Fare Breakdown</Text>
                  {showFareBreakdown ? <ChevronUp size={14} color={COLORS.primary} /> : <ChevronDown size={14} color={COLORS.primary} />}
                </TouchableOpacity>
              </View>
              <Text style={styles.priceText}>₱{currentFare.toFixed(2)}</Text>
            </View>

            {showFareBreakdown && (
              <View style={styles.breakdownDetails}>
                <View style={styles.breakdownRow}>
                  <Text style={styles.breakdownLabel}>Base Fare (First 2km)</Text>
                  <Text style={styles.breakdownValue}>₱{serviceType === 'passenger' ? '50.00' : '60.00'}</Text>
                </View>
                <View style={styles.breakdownRow}>
                  <Text style={styles.breakdownLabel}>Distance Charge</Text>
                  <Text style={styles.breakdownValue}>₱{(currentFare - (serviceType === 'passenger' ? 50 : 60)).toFixed(2)}</Text>
                </View>
                <View style={[styles.breakdownRow, { borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 6, marginTop: 4 }]}>
                  <Text style={[styles.breakdownLabel, { fontWeight: '700', color: COLORS.text }]}>Total Estimated Fare</Text>
                  <Text style={[styles.breakdownValue, { fontWeight: '800', color: COLORS.primary }]}>₱{currentFare.toFixed(2)}</Text>
                </View>
              </View>
            )}
          </View>
        ) : (
          <View style={styles.emptyFare}>
            <Info size={18} color={COLORS.primary} />
            <Text style={styles.emptyFareText}>Select pickup & drop-off to view Philippine Peso fare</Text>
          </View>
        )}

        {/* Book Button */}
        <TouchableOpacity 
          style={[styles.bookButton, (!pickup || !dropoff || bookingState !== 'idle') && styles.disabledButton]} 
          onPress={handleBook}
          disabled={!pickup || !dropoff || bookingState !== 'idle'}
        >
          {bookingState === 'processing' ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <ActivityIndicator size="small" color="#FFF" />
              <Text style={styles.bookButtonText}>Processing Booking...</Text>
            </View>
          ) : (
            <>
              <Text style={styles.bookButtonText}>Book Byahe Now</Text>
              <ArrowRight size={20} color="#FFF" />
            </>
          )}
        </TouchableOpacity>

      </ScrollView>

      {/* Radar Flow Modal */}
      <Modal visible={bookingState === 'radar'} animationType="fade" transparent={false}>
        <View style={styles.radarModalContainer}>
          <View style={styles.radarWrapper}>
            <RadarPulse delay={0} />
            <RadarPulse delay={600} />
            <RadarPulse delay={1200} />
            <View style={styles.radarCenter}>
              <Bike size={36} color="#FFF" />
            </View>
          </View>
          <Text style={styles.radarTitle}>Finding your Byahe rider...</Text>
          <Text style={styles.radarSub}>Connecting with nearby Byahe motorcycle partners in your area...</Text>
        </View>
      </Modal>

      {/* Matched Rider Card Modal */}
      <Modal visible={bookingState === 'matched'} animationType="slide" transparent>
        <View style={styles.matchedModalOverlay}>
          <View style={styles.matchedCard}>
            <View style={styles.matchedHeader}>
              <CheckCircle2 size={32} color={COLORS.success} />
              <Text style={styles.matchedTitle}>Rider Matched Successfully!</Text>
            </View>

            <View style={styles.riderProfileBox}>
              <View style={[styles.avatarBox, { backgroundColor: matchedBooking?.rider?.avatarColor || COLORS.primary }]}>
                <Text style={styles.avatarText}>{matchedBooking?.rider?.name?.charAt(0) || 'K'}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.riderName}>{matchedBooking?.rider?.name}</Text>
                <Text style={styles.motorText}>{matchedBooking?.rider?.motorcycleModel} • <Text style={{ fontWeight: '800' }}>{matchedBooking?.rider?.plateNumber}</Text></Text>
                <View style={styles.ratingRow}>
                  <Star size={14} color={COLORS.warning} fill={COLORS.warning} />
                  <Text style={styles.ratingText}>{matchedBooking?.rider?.rating} ({matchedBooking?.rider?.totalTrips} trips)</Text>
                </View>
              </View>
            </View>

            <TouchableOpacity 
              style={styles.doneMatchedBtn} 
              onPress={() => {
                setBookingState('idle');
                setPickup(null);
                setDropoff(null);
                setFareData(null);
              }}
            >
              <Text style={styles.doneMatchedBtnText}>View in Activity & Track Ride</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Native FullScreen LocationPickerModal */}
      <LocationPickerModal
        visible={modalVisible}
        mode={modalMode}
        onClose={() => setModalVisible(false)}
        onSelect={handleSelectLocation}
        title={modalMode === 'pickup' ? 'Where to pick you up?' : 'Where are you going?'}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  headerBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 12, backgroundColor: COLORS.background, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  headerBrand: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerIconBox: { width: 38, height: 38, borderRadius: 12, backgroundColor: COLORS.secondary, justifyContent: 'center', alignItems: 'center', shadowColor: COLORS.secondary, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 4, elevation: 3 },
  headerTitle: { fontSize: 18, fontWeight: '900', color: COLORS.secondary, letterSpacing: 1 },
  headerSubtitle: { fontSize: 11, fontWeight: '600', color: COLORS.textSecondary },
  secureBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#ECFDF5', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, borderWidth: 1, borderColor: '#A7F3D0' },
  secureText: { fontSize: 12, fontWeight: '700', color: COLORS.success },
  scrollContent: { padding: 16, paddingBottom: 50 },
  mapContainer: { height: 260, width: '100%', borderRadius: 20, overflow: 'hidden', marginBottom: 16, borderWidth: 1, borderColor: COLORS.border },
  map: { ...StyleSheet.absoluteFillObject },
  locationCard: { backgroundColor: COLORS.surface, borderRadius: 20, padding: 16, borderWidth: 1, borderColor: COLORS.border },
  locationItem: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  locationTextContainer: { flex: 1 },
  locationLabel: { fontSize: 11, color: COLORS.textSecondary, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  locationName: { fontSize: 15, color: COLORS.text, fontWeight: '700', marginTop: 2 },
  placeholder: { color: COLORS.textSecondary, fontWeight: '400' },
  connector: { width: 2, height: 18, backgroundColor: COLORS.border, marginLeft: 4, marginVertical: 4 },
  serviceRow: { flexDirection: 'row', gap: 12, marginTop: 16 },
  serviceCard: { flex: 1, backgroundColor: COLORS.surface, borderRadius: 16, padding: 14, alignItems: 'center', borderWidth: 2, borderColor: 'transparent' },
  activeService: { borderColor: COLORS.primary, backgroundColor: '#FFF8EB' },
  iconBox: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#FFF', justifyContent: 'center', alignItems: 'center', marginBottom: 6, borderWidth: 1, borderColor: COLORS.border },
  activeIconBox: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  serviceName: { fontSize: 14, fontWeight: '700', color: COLORS.textSecondary },
  activeServiceText: { color: COLORS.primary },
  serviceSub: { fontSize: 11, color: COLORS.textSecondary, marginTop: 2 },
  fareContainer: { marginTop: 16, padding: 16, backgroundColor: COLORS.surface, borderRadius: 16, borderWidth: 1, borderColor: COLORS.border },
  fareMain: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  distanceText: { fontSize: 13, color: COLORS.textSecondary, fontWeight: '600' },
  priceText: { fontSize: 22, fontWeight: '900', color: COLORS.text },
  breakdownToggle: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  breakdownText: { fontSize: 12, color: COLORS.primary, fontWeight: '700' },
  breakdownDetails: { marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: COLORS.border, gap: 6 },
  breakdownRow: { flexDirection: 'row', justifyContent: 'space-between' },
  breakdownLabel: { fontSize: 12, color: COLORS.textSecondary },
  breakdownValue: { fontSize: 12, fontWeight: '600', color: COLORS.text },
  skeletonContainer: { marginTop: 16, height: 70, backgroundColor: COLORS.surface, borderRadius: 16, justifyContent: 'center', alignItems: 'center', flexDirection: 'row', gap: 12, borderWidth: 1, borderColor: COLORS.border },
  loadingText: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '600' },
  emptyFare: { marginTop: 16, height: 70, backgroundColor: '#FFF8EB', borderRadius: 16, justifyContent: 'center', alignItems: 'center', flexDirection: 'row', gap: 8, borderStyle: 'dashed', borderWidth: 1, borderColor: COLORS.primary, paddingHorizontal: 16 },
  emptyFareText: { color: COLORS.secondary, fontSize: 12, fontWeight: '600', textAlign: 'center', flex: 1 },
  bookButton: { marginTop: 16, backgroundColor: COLORS.primary, height: 56, borderRadius: 18, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10, shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 6 },
  disabledButton: { backgroundColor: COLORS.border, shadowOpacity: 0, elevation: 0 },
  bookButtonText: { color: '#FFF', fontSize: 16, fontWeight: '800', letterSpacing: 0.5 },

  // Radar & Matched Modals
  radarModalContainer: { flex: 1, backgroundColor: COLORS.background, justifyContent: 'center', alignItems: 'center', padding: 32 },
  radarPulse: { position: 'absolute', width: 90, height: 90, borderRadius: 45, backgroundColor: COLORS.primary },
  radarWrapper: { width: 140, height: 140, justifyContent: 'center', alignItems: 'center', marginBottom: 32 },
  radarCenter: { width: 70, height: 70, borderRadius: 35, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center', zIndex: 10, shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 10, elevation: 6 },
  radarTitle: { fontSize: 22, fontWeight: '800', color: COLORS.text, marginBottom: 10, textAlign: 'center' },
  radarSub: { fontSize: 14, color: COLORS.textSecondary, textAlign: 'center', lineHeight: 20 },

  matchedModalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  matchedCard: { backgroundColor: COLORS.background, borderRadius: 28, padding: 24, width: '100%', alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 10 },
  matchedHeader: { alignItems: 'center', gap: 10, marginBottom: 20 },
  matchedTitle: { fontSize: 20, fontWeight: '900', color: COLORS.text },
  riderProfileBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.surface, borderRadius: 20, padding: 16, width: '100%', gap: 14, borderWidth: 1, borderColor: COLORS.border, marginBottom: 24 },
  avatarBox: { width: 56, height: 56, borderRadius: 28, justifyContent: 'center', alignItems: 'center' },
  avatarText: { fontSize: 22, fontWeight: '800', color: '#FFF' },
  riderName: { fontSize: 16, fontWeight: '800', color: COLORS.text, marginBottom: 2 },
  motorText: { fontSize: 13, color: COLORS.textSecondary, marginBottom: 4 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ratingText: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  doneMatchedBtn: { backgroundColor: COLORS.primary, width: '100%', height: 52, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
  doneMatchedBtnText: { color: '#FFF', fontSize: 15, fontWeight: '800' },
});
