import React, { useState, useEffect, useRef, useCallback } from 'react';
import { StyleSheet, View, Text, TextInput, TouchableOpacity, FlatList, ActivityIndicator, Platform, Keyboard, SafeAreaView, ScrollView, Modal, Dimensions } from 'react-native';
import OsmMapView from './OsmMapView';
import * as Location from 'expo-location';
import { searchLocations, reverseGeocode } from './api';
import Toast from 'react-native-toast-message';
import { MapPin, Search, Navigation, X, Check, Map as MapIcon, LocateFixed, Briefcase, Home, Star } from 'lucide-react-native';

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
  overlay: 'rgba(0, 0, 0, 0.5)',
};

const RIZAL_REGION = {
  latitude: 14.5995,
  longitude: 120.9842,
  latitudeDelta: 0.0922,
  longitudeDelta: 0.0421,
};

const PRESETS = [
  { name: 'Tanay Public Market', address: 'Tanay, Rizal', lat: 14.4984, lng: 121.2847 },
  { name: 'Antipolo Cathedral', address: 'Antipolo, Rizal', lat: 14.5878, lng: 121.1764 },
  { name: 'SM Megamall', address: 'Ortigas Center, Mandaluyong', lat: 14.5855, lng: 121.0568 },
  { name: 'BGC High Street', address: 'Taguig, Metro Manila', lat: 14.5518, lng: 121.0494 },
  { name: 'Ayala Makati', address: 'Makati CBD, Metro Manila', lat: 14.5547, lng: 121.0244 },
  { name: 'Cubao Gateway', address: 'Araneta City, Quezon City', lat: 14.6201, lng: 121.0532 },
];

export default function LocationPickerModal({
  visible,
  onClose,
  onSelect,
  title = 'Select Location',
  initialLocation = null,
  mode = 'pickup', // 'pickup' | 'dropoff'
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [region, setRegion] = useState(initialLocation ? { ...RIZAL_REGION, latitude: initialLocation.lat, longitude: initialLocation.lng } : RIZAL_REGION);
  const [userLocation, setUserLocation] = useState(null);
  const [selectedPin, setSelectedPin] = useState(initialLocation || { lat: 14.5995, lng: 120.9842, name: 'Tanay, Rizal', address: 'Tanay, Rizal, Philippines' });
  const [reverseGeocoding, setReverseGeocoding] = useState(false);
  const mapRef = useRef(null);
  const debounceRef = useRef(null);

  // Request location permission and get current position
  useEffect(() => {
    const getCurrentLocation = async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') return;

        const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        const coords = {
          lat: location.coords.latitude,
          lng: location.coords.longitude,
        };
        setUserLocation(coords);
        if (!initialLocation) {
          const newRegion = { ...RIZAL_REGION, latitude: coords.lat, longitude: coords.lng };
          setRegion(newRegion);
        }
      } catch (e) {
        console.error('Failed to get location:', e);
      }
    };

    if (visible) {
      getCurrentLocation();
    }
  }, [visible, initialLocation]);

  const handleSearch = useCallback((text) => {
    setQuery(text);
    if (debounceRef.current) clearTimeout(debounceRef.current);

    debounceRef.current = setTimeout(async () => {
      if (text.length < 3) {
        setResults([]);
        return;
      }
      setSearching(true);
      const data = await searchLocations(text);
      setResults(data);
      setSearching(false);
    }, 500);
  }, []);

  const handleRegionChangeComplete = async (newRegion) => {
    const { latitude, longitude } = newRegion;
    const newCoords = { lat: latitude, lng: longitude };
    setSelectedPin(newCoords);
    setReverseGeocoding(true);

    try {
      const data = await reverseGeocode(latitude, longitude);
      if (data && data.display_name) {
        setSelectedPin({
          lat: latitude,
          lng: longitude,
          name: data.display_name.split(',')[0],
          address: data.display_name,
        });
      } else {
        setSelectedPin({
          lat: latitude,
          lng: longitude,
          name: 'Pindot Location',
          address: `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`,
        });
      }
    } catch (e) {
      setSelectedPin({
        lat: latitude,
        lng: longitude,
        name: 'Selected Pin',
        address: `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`,
      });
    } finally {
      setReverseGeocoding(false);
    }
  };

  const handleSelectLocation = (loc) => {
    const newLoc = {
      lat: loc.lat,
      lng: loc.lng,
      name: loc.name || loc.displayName?.split(',')[0] || 'Selected Location',
      address: loc.address || loc.displayName || 'Selected Location',
    };
    setSelectedPin(newLoc);
    const newRegion = { ...region, latitude: loc.lat, longitude: loc.lng, latitudeDelta: 0.005, longitudeDelta: 0.005 };
    setRegion(newRegion);
    setResults([]);
    setQuery('');
    Keyboard.dismiss();
  };

  const handleUseCurrentLocation = async () => {
    if (userLocation) {
      setReverseGeocoding(true);
      try {
        const data = await reverseGeocode(userLocation.lat, userLocation.lng);
        handleSelectLocation({
          lat: userLocation.lat,
          lng: userLocation.lng,
          name: 'Current Location',
          address: data?.display_name || 'Near your location',
        });
      } catch (e) {
        handleSelectLocation({ lat: userLocation.lat, lng: userLocation.lng, name: 'Current Location' });
      } finally {
        setReverseGeocoding(false);
      }
    } else {
      Toast.show({ type: 'info', text1: 'GPS not available', text2: 'Please search or pick from map' });
    }
  };

  const handleConfirm = () => {
    if (selectedPin) {
      onSelect(selectedPin);
      onClose();
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.iconBtn}>
            <X color={COLORS.text} size={24} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{title}</Text>
          <TouchableOpacity onPress={handleConfirm} disabled={!selectedPin} style={[styles.iconBtn, !selectedPin && styles.disabled]}>
            <Check color={selectedPin ? COLORS.primary : COLORS.border} size={24} />
          </TouchableOpacity>
        </View>

        {/* Search & Chips Section */}
        <View style={styles.searchContainer}>
          <View style={styles.searchBar}>
            <Search color={COLORS.textSecondary} size={20} />
            <TextInput
              style={styles.input}
              placeholder="Search address or place in Philippines..."
              value={query}
              onChangeText={handleSearch}
              placeholderTextColor={COLORS.textSecondary}
            />
            {searching && <ActivityIndicator size="small" color={COLORS.primary} />}
          </View>

          {results.length > 0 ? (
            <FlatList
              data={results}
              keyExtractor={(item, index) => index.toString()}
              style={styles.resultsList}
              renderItem={({ item }) => (
                <TouchableOpacity style={styles.resultItem} onPress={() => handleSelectLocation(item)}>
                  <MapPin color={COLORS.primary} size={18} />
                  <View style={styles.resultText}>
                    <Text style={styles.resultName} numberOfLines={1}>{item.displayName.split(',')[0]}</Text>
                    <Text style={styles.resultAddr} numberOfLines={1}>{item.displayName}</Text>
                  </View>
                </TouchableOpacity>
              )}
            />
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.presetsContainer} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
              <TouchableOpacity style={styles.currentLocBtn} onPress={handleUseCurrentLocation}>
                <Navigation color={COLORS.primary} size={16} />
                <Text style={styles.currentLocText}>My Location</Text>
              </TouchableOpacity>
              {PRESETS.map((p, i) => (
                <TouchableOpacity key={i} style={styles.presetChip} onPress={() => handleSelectLocation(p)}>
                  <Text style={styles.presetText}>{p.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
        </View>

        {/* Large Interactive MapView (flex: 1) with Centered Fixed Pin */}
        <View style={styles.mapWrapper}>
          <OsmMapView
            style={styles.map}
            region={region}
            onRegionChangeComplete={handleRegionChangeComplete}
            height={'100%'}
          />
          
          {/* Centered Fixed Pin Marker overlay */}
          <View style={styles.centerPinMarkerContainer} pointerEvents="none">
            <View style={styles.centerPinDot} />
            <View style={styles.centerPinIconBox}>
              <MapPin size={28} color={COLORS.primary} fill={COLORS.primary} />
            </View>
          </View>

          {reverseGeocoding && (
            <View style={styles.loadingOverlay}>
              <ActivityIndicator size="small" color={COLORS.primary} />
            </View>
          )}

          <View style={styles.mapOverlay}>
            <Text style={styles.mapHint}>Move map to position pin</Text>
          </View>
        </View>

        {/* Bottom Pinned Confirm Button & Address Preview */}
        <View style={styles.footer}>
          <View style={styles.selectionInfo}>
            <MapPin color={COLORS.primary} size={24} />
            <View style={styles.selectionText}>
              <Text style={styles.selectionName} numberOfLines={1}>{selectedPin?.name || 'Selected Location'}</Text>
              <Text style={styles.selectionAddr} numberOfLines={1}>{selectedPin?.address || 'Move map to select spot'}</Text>
            </View>
          </View>
          <TouchableOpacity style={styles.confirmFullBtn} onPress={handleConfirm}>
            <Text style={styles.confirmFullText}>Confirm Location</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.text,
  },
  iconBtn: {
    padding: 6,
  },
  disabled: {
    opacity: 0.3,
  },
  searchContainer: {
    padding: 16,
    zIndex: 10,
    backgroundColor: COLORS.background,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 48,
    gap: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: COLORS.text,
    fontWeight: '600',
  },
  resultsList: {
    marginTop: 8,
    maxHeight: 180,
    backgroundColor: '#FFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  resultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 12,
  },
  resultText: {
    flex: 1,
  },
  resultName: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  resultAddr: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  presetsContainer: {
    marginTop: 10,
  },
  currentLocBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF8EB',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
    borderWidth: 1,
    borderColor: '#f3a304',
  },
  currentLocText: {
    color: COLORS.primary,
    fontWeight: '700',
    fontSize: 12,
  },
  presetChip: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  presetText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '600',
  },
  mapWrapper: {
    flex: 1,
    position: 'relative',
    height: '100%',
  },
  map: {
    ...StyleSheet.absoluteFillObject,
  },
  centerPinMarkerContainer: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginLeft: -14,
    marginTop: -38,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  centerPinDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#584630',
    position: 'absolute',
    bottom: 2,
  },
  centerPinIconBox: {
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 16,
    right: 16,
    backgroundColor: 'rgba(255,255,255,0.9)',
    padding: 8,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  mapOverlay: {
    position: 'absolute',
    top: 16,
    alignSelf: 'center',
    backgroundColor: 'rgba(88,70,48,0.85)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
  },
  mapHint: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '700',
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.background,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 10,
  },
  selectionInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  selectionText: {
    flex: 1,
  },
  selectionName: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.text,
  },
  selectionAddr: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  confirmFullBtn: {
    backgroundColor: COLORS.primary,
    height: 52,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  confirmFullText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '800',
  },
});
