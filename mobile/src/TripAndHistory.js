import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, ScrollView, FlatList, Modal, ActivityIndicator, Dimensions, Platform, Animated, TextInput, KeyboardAvoidingView, Switch } from 'react-native';
import OsmMapView from './OsmMapView';
import { MapPin, Phone, MessageCircle, Star, CheckCircle2, Package, User, X, Clock, Navigation, History, ShieldCheck, Heart, Zap, Smile, Bike, Send, PhoneCall, AlertCircle, ArrowRight, Play, Square } from 'lucide-react-native';
import Toast from 'react-native-toast-message';
import { getBookings, updateBookingStatus, rateBooking } from './api';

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
  warning: '#a57105',
  error: '#EF4444',
  overlay: 'rgba(0, 0, 0, 0.6)',
  cardBg: '#FFFFFF',
};

const DEFAULT_REGION = {
  latitude: 14.5995,
  longitude: 120.9842,
  latitudeDelta: 0.05,
  longitudeDelta: 0.05,
};

const RadarPulse = ({ delay = 0 }) => {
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
};

export default function TripAndHistory() {
  const [bookings, setBookings] = useState([]);
  const [activeBooking, setActiveBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showLiveTrip, setShowLiveTrip] = useState(false);
  const [showRatingModal, setShowRatingModal] = useState(false);
  const [rating, setRating] = useState(5);
  const [selectedFeedback, setSelectedFeedback] = useState([]);

  // Demo & Animation States
  const [isAutoPlay, setIsAutoPlay] = useState(false);
  const [demoProgress, setDemoProgress] = useState(0); // 0 to 1 for interpolation

  // Chat & Call State
  const [showChatModal, setShowChatModal] = useState(false);
  const [chatMessages, setChatMessages] = useState([
    { id: 1, sender: 'rider', text: 'Hello po! Accept ko na po booking niyo. Heading to your pickup location na po ako.', time: 'Just now' }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [showCallModal, setShowCallModal] = useState(false);

  const mapRef = useRef(null);
  const feedbackChips = ['Safe Rider', 'Clean Helmet', 'Friendly', 'Fast', 'Great Route'];
  const presetMessages = [
    'Nandito na po ako sa labas',
    'Saan po kayo banda?',
    'On my way na po!',
    'Opo, copy po, wait lang po.',
    'Traffic po konti pero malapit na.'
  ];

  const fetchBookings = useCallback(async () => {
    try {
      const data = await getBookings();
      setBookings(data.reverse());
      
      // Auto-open live trip if there's an ongoing booking
      const ongoing = data.find(b => b.status !== 'completed' && b.status !== 'cancelled');
      if (ongoing && !activeBooking) {
        setActiveBooking(ongoing);
        setShowLiveTrip(true);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [activeBooking]);

  useEffect(() => {
    fetchBookings();
    const interval = setInterval(fetchBookings, 10000); // Polling
    return () => clearInterval(interval);
  }, [fetchBookings]);

  // Demo Timer Logic
  useEffect(() => {
    let interval;
    if (isAutoPlay && activeBooking && activeBooking.status !== 'completed' && activeBooking.status !== 'searching') {
      const stageDuration = 4000; 
      const tick = 100; 
      const increment = tick / stageDuration;

      interval = setInterval(() => {
        setDemoProgress(prev => {
          const next = prev + increment;
          if (next >= 1) {
            handleSimulateNext();
            return 0;
          }
          return next;
        });
      }, tick);
    } else {
      setDemoProgress(0);
    }
    return () => clearInterval(interval);
  }, [isAutoPlay, activeBooking?.status]);

  const handleUpdateStatus = async (status) => {
    if (!activeBooking) return;
    try {
      // Mock update for demo bookings
      const updated = activeBooking.id > 1000000000 
        ? { ...activeBooking, status } 
        : await updateBookingStatus(activeBooking.id, status);
      
      setActiveBooking(updated);
      fetchBookings();

      if (status === 'accepted') {
        Toast.show({ type: 'info', text1: '🏍️ Rider Found!', text2: 'Rider is heading to your pickup' });
      } else if (status === 'arriving') {
        Toast.show({ type: 'info', text1: '🏍️ Your Byahe rider has arrived!', text2: 'Meet your rider at the pickup point.' });
      } else if (status === 'on_trip') {
        Toast.show({ type: 'success', text1: '🚀 Trip Started!', text2: 'Heading to your destination' });
      } else if (status === 'completed') {
        Toast.show({ type: 'success', text1: '🎉 Arrived at Destination!', text2: 'Thank you for riding with Byahe!' });
        setShowLiveTrip(false);
        setShowRatingModal(true);
      } else if (status === 'cancelled') {
        setShowLiveTrip(false);
        setActiveBooking(null);
        Toast.show({ type: 'info', text1: 'Search Cancelled', text2: 'Your booking request was cancelled.' });
      }
    } catch (e) {
      Toast.show({ type: 'error', text1: 'Update Failed', text2: e.message });
    }
  };

  const handleSimulateNext = () => {
    if (!activeBooking) return;
    setDemoProgress(0);
    if (activeBooking.status === 'searching') handleUpdateStatus('accepted');
    else if (activeBooking.status === 'accepted') handleUpdateStatus('arriving');
    else if (activeBooking.status === 'arriving') handleUpdateStatus('on_trip');
    else if (activeBooking.status === 'on_trip') handleUpdateStatus('completed');
  };

  const handleSubmitRating = async () => {
    try {
      await rateBooking(activeBooking.id, rating, selectedFeedback.join(', '));
      Toast.show({ type: 'success', text1: 'Thank you!', text2: 'Your rating helps us improve.' });
      setShowRatingModal(false);
      setActiveBooking(null);
      fetchBookings();
    } catch (e) {
      Toast.show({ type: 'error', text1: 'Rating Failed', text2: e.message });
    }
  };

  const toggleFeedback = (chip) => {
    setSelectedFeedback(prev => 
      prev.includes(chip) ? prev.filter(c => c !== chip) : [...prev, chip]
    );
  };

  const sendChatMessage = (textToSend) => {
    const text = textToSend || chatInput;
    if (!text.trim()) return;
    const newMsg = { id: Date.now(), sender: 'customer', text, time: 'Just now' };
    setChatMessages(prev => [...prev, newMsg]);
    setChatInput('');

    // Simulate rider reply after 1.5s
    setTimeout(() => {
      const replyMsg = { id: Date.now() + 1, sender: 'rider', text: 'Sige po, copy!', time: 'Just now' };
      setChatMessages(prev => [...prev, replyMsg]);
    }, 1500);
  };

  const renderHistoryItem = ({ item }) => (
    <TouchableOpacity 
      style={styles.historyItem}
      onPress={() => {
        if (item.status !== 'completed' && item.status !== 'cancelled') {
          setActiveBooking(item);
          setShowLiveTrip(true);
        } else {
          setActiveBooking(item);
          setShowRatingModal(true);
        }
      }}
    >
      <View style={styles.historyHeader}>
        <View style={styles.historyType}>
          {item.serviceType === 'passenger' ? <User size={16} color={COLORS.primary} /> : <Package size={16} color={COLORS.primary} />}
          <Text style={styles.historyTypeText}>{item.serviceType === 'passenger' ? 'MC Taxi' : 'Padala'}</Text>
        </View>
        <Text style={[styles.statusBadge, { color: item.status === 'completed' ? COLORS.success : item.status === 'cancelled' ? COLORS.error : COLORS.warning }]}>
          {item.status.toUpperCase()}
        </Text>
      </View>
      
      <View style={styles.historyRoute}>
        <View style={styles.historyLine} />
        <View style={styles.historyText}>
          <Text style={styles.historyLoc} numberOfLines={1}>{item.pickup}</Text>
          <Text style={styles.historyLoc} numberOfLines={1}>{item.dropoff}</Text>
        </View>
      </View>

      <View style={styles.historyFooter}>
        <Text style={styles.historyDate}>{new Date(item.createdAt).toLocaleDateString()}</Text>
        <Text style={styles.historyPrice}>₱{item.fare?.toFixed(2) || '75.00'}</Text>
      </View>
    </TouchableOpacity>
  );

  // Calculate Map Region & Rider marker position with interpolation
  const mapRegion = useMemo(() => {
    if (activeBooking?.pickupCoords && activeBooking?.dropoffCoords) {
      const latMin = Math.min(activeBooking.pickupCoords.lat, activeBooking.dropoffCoords.lat);
      const latMax = Math.max(activeBooking.pickupCoords.lat, activeBooking.dropoffCoords.lat);
      const lngMin = Math.min(activeBooking.pickupCoords.lng, activeBooking.dropoffCoords.lng);
      const lngMax = Math.max(activeBooking.pickupCoords.lng, activeBooking.dropoffCoords.lng);
      return {
        latitude: (latMin + latMax) / 2,
        longitude: (lngMin + lngMax) / 2,
        latitudeDelta: Math.max(0.02, (latMax - latMin) * 1.5),
        longitudeDelta: Math.max(0.02, (lngMax - lngMin) * 1.5),
      };
    }
    return DEFAULT_REGION;
  }, [activeBooking]);

  const riderMarkerCoords = useMemo(() => {
    if (!activeBooking?.pickupCoords || !activeBooking?.dropoffCoords) return DEFAULT_REGION;
    const p = activeBooking.pickupCoords;
    const d = activeBooking.dropoffCoords;
    const status = activeBooking.status;

    const lerp = (start, end, t) => start + (end - start) * t;

    if (status === 'accepted') {
      // Start from offset, move to pickup
      const startLat = p.lat + 0.005;
      const startLng = p.lng + 0.005;
      return { 
        lat: lerp(startLat, p.lat, demoProgress), 
        lng: lerp(startLng, p.lng, demoProgress) 
      };
    } else if (status === 'arriving') {
      return { lat: p.lat, lng: p.lng };
    } else if (status === 'on_trip') {
      // Move from pickup to dropoff
      return { 
        lat: lerp(p.lat, d.lat, demoProgress), 
        lng: lerp(p.lng, d.lng, demoProgress) 
      };
    } else {
      return { lat: d.lat, lng: d.lng };
    }
  }, [activeBooking, demoProgress]);

  const progressPercentage = useMemo(() => {
    const s = activeBooking?.status;
    if (s === 'searching') return 10;
    if (s === 'accepted') return 10 + (demoProgress * 25); // 10 to 35
    if (s === 'arriving') return 35;
    if (s === 'on_trip') return 35 + (demoProgress * 65); // 35 to 100
    if (s === 'completed') return 100;
    return 0;
  }, [activeBooking?.status, demoProgress]);

  const statusPillText = useMemo(() => {
    const s = activeBooking?.status;
    if (s === 'searching') return 'Matching you with a nearby Byahe rider...';
    if (s === 'accepted') return 'Rider is heading to your pickup';
    if (s === 'arriving') return 'Rider has arrived at pickup!';
    if (s === 'on_trip') return 'On the way to Drop-off';
    if (s === 'completed') return 'Arrived at destination';
    return 'Processing trip...';
  }, [activeBooking?.status]);

  return (
    <View style={styles.container}>
      <View style={styles.screenHeader}>
        <History size={24} color={COLORS.text} />
        <Text style={styles.screenTitle}>My Activities</Text>
        <TouchableOpacity 
          style={styles.newTestBookingBtn} 
          onPress={() => {
            const mock = {
              id: Date.now(),
              serviceType: 'passenger',
              pickup: 'Ayala Triangle Gardens, Makati',
              dropoff: 'BGC High Street, Taguig',
              pickupCoords: { lat: 14.5558, lng: 121.0235 },
              dropoffCoords: { lat: 14.5528, lng: 121.0503 },
              fare: 95.00,
              status: 'searching',
              rider: {
                name: 'Juan Dela Cruz',
                phone: '09171234567',
                motorcycleModel: 'Honda TMX 155',
                plateNumber: 'ABC-1234',
                rating: 4.9,
                totalTrips: 342,
                avatarColor: '#f3a304'
              },
              createdAt: new Date().toISOString()
            };
            setActiveBooking(mock);
            setShowLiveTrip(true);
            setDemoProgress(0);
          }}
        >
          <Text style={styles.newTestBookingText}>+ Demo Live Trip</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : (
        <FlatList
          data={bookings}
          renderItem={renderHistoryItem}
          keyExtractor={item => item.id.toString()}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Smile size={64} color={COLORS.textSecondary} />
              <Text style={styles.emptyText}>No rides yet. Let's go!</Text>
            </View>
          }
        />
      )}

      {/* Live Trip Modal / Screen */}
      <Modal visible={showLiveTrip} animationType="slide" transparent={false}>
        <View style={styles.liveTripContainer}>
          {activeBooking?.status === 'searching' ? (
            <View style={styles.searchingContainer}>
              <View style={styles.radarWrapper}>
                <RadarPulse delay={0} />
                <RadarPulse delay={600} />
                <RadarPulse delay={1200} />
                <View style={styles.radarCenter}>
                  <Bike size={36} color="#FFF" />
                </View>
              </View>
              <Text style={styles.searchingTitle}>Matching you with a nearby Byahe rider...</Text>
              <Text style={styles.searchingSub}>Scanning nearby motorcycle partners in your area for the fastest pickup.</Text>
              
              <View style={styles.searchingRouteCard}>
                <View style={styles.routeRow}>
                  <MapPin size={16} color={COLORS.success} />
                  <Text style={styles.routeText} numberOfLines={1}>{activeBooking?.pickup}</Text>
                </View>
                <View style={styles.routeRow}>
                  <MapPin size={16} color={COLORS.error} />
                  <Text style={styles.routeText} numberOfLines={1}>{activeBooking?.dropoff}</Text>
                </View>
              </View>

              <View style={styles.searchingActions}>
                <TouchableOpacity 
                  style={styles.demoAcceptBtn} 
                  onPress={() => handleUpdateStatus('accepted')}
                >
                  <Text style={styles.demoAcceptBtnText}>Simulate Rider Found (Accept)</Text>
                </TouchableOpacity>
                
                <TouchableOpacity 
                  style={styles.cancelSearchBtn} 
                  onPress={() => handleUpdateStatus('cancelled')}
                >
                  <Text style={styles.cancelSearchBtnText}>Cancel Search</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={{ flex: 1 }}>
              <View style={styles.mapContainer}>
                <OsmMapView
                  style={StyleSheet.absoluteFillObject}
                  region={mapRegion}
                  pickup={activeBooking?.pickupCoords}
                  dropoff={activeBooking?.dropoffCoords}
                  riderCoords={riderMarkerCoords}
                  tripStage={activeBooking?.status}
                  height={340}
                />

                <TouchableOpacity style={styles.mapCloseBtn} onPress={() => {
                  setShowLiveTrip(false);
                  setIsAutoPlay(false);
                }}>
                  <X size={20} color={COLORS.text} />
                </TouchableOpacity>

                {/* Arriving Pulsing Banner */}
                {activeBooking?.status === 'arriving' && (
                  <View style={styles.arrivingPulseBanner}>
                    <Text style={styles.arrivingPulseText}>Rider Arrived — Meet at Pickup</Text>
                  </View>
                )}

                <View style={styles.statusPillHeader}>
                  <View style={[styles.statusDot, { backgroundColor: activeBooking?.status === 'arriving' ? COLORS.warning : COLORS.primary }]} />
                  <Text style={styles.statusPillText}>{statusPillText}</Text>
                </View>

                <View style={styles.etaBarCard}>
                  <View style={styles.etaInfoRow}>
                    <View style={styles.etaItem}>
                      <Clock size={14} color={COLORS.primary} />
                      <Text style={styles.etaText}>
                        {activeBooking?.status === 'accepted' ? `${Math.max(1, Math.ceil(3 - (demoProgress * 2)))} mins away` : activeBooking?.status === 'arriving' ? 'Rider at pickup' : `${Math.max(1, Math.ceil(12 - (demoProgress * 11)))} mins to drop-off`}
                      </Text>
                    </View>
                    <Text style={styles.etaDistance}>
                      {activeBooking?.serviceType === 'passenger' ? 'MC Taxi' : 'Padala'} • ₱{activeBooking?.fare?.toFixed(2)}
                    </Text>
                  </View>
                  <View style={styles.progressBarBg}>
                    <View style={[styles.progressBarFill, { width: `${progressPercentage}%` }]} />
                  </View>
                </View>
              </View>

              <View style={styles.bottomRiderSheet}>
                <View style={styles.sheetHandle} />

                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 30 }}>
                  <View style={styles.riderCard}>
                    <View style={[styles.riderAvatar, { backgroundColor: activeBooking?.rider?.avatarColor || COLORS.primary }]}>
                      <Text style={styles.riderAvatarText}>{activeBooking?.rider?.name?.charAt(0) || 'J'}</Text>
                    </View>
                    <View style={styles.riderDetails}>
                      <View style={styles.riderNameRow}>
                        <Text style={styles.riderName}>{activeBooking?.rider?.name || 'Juan Dela Cruz'}</Text>
                        <View style={styles.verifiedBadge}>
                          <ShieldCheck size={12} color="#FFF" />
                          <Text style={styles.verifiedText}>Verified</Text>
                        </View>
                      </View>
                      <Text style={styles.riderMotorModel}>
                        {activeBooking?.rider?.motorcycleModel || 'Honda TMX 155'} • <Text style={styles.plateText}>{activeBooking?.rider?.plateNumber || 'ABC-1234'}</Text>
                      </Text>
                      <View style={styles.riderRatingRow}>
                        <Star size={13} color={COLORS.warning} fill={COLORS.warning} />
                        <Text style={styles.riderRatingNum}>{activeBooking?.rider?.rating || 4.9} ({activeBooking?.rider?.totalTrips || 342} trips)</Text>
                      </View>
                    </View>
                    
                    <View style={styles.riderActionsCol}>
                      <TouchableOpacity 
                        style={styles.riderActionCircle} 
                        onPress={() => setShowCallModal(true)}
                      >
                        <Phone size={18} color={COLORS.primary} />
                      </TouchableOpacity>
                      <TouchableOpacity 
                        style={styles.riderActionCircle} 
                        onPress={() => setShowChatModal(true)}
                      >
                        <MessageCircle size={18} color={COLORS.primary} />
                      </TouchableOpacity>
                    </View>
                  </View>

                  <View style={styles.routeSummaryBox}>
                    <View style={styles.miniRouteRow}>
                      <MapPin size={14} color={COLORS.success} />
                      <Text style={styles.miniRouteText} numberOfLines={1}>{activeBooking?.pickup}</Text>
                    </View>
                    <View style={styles.miniRouteConnector} />
                    <View style={styles.miniRouteRow}>
                      <MapPin size={14} color={COLORS.error} />
                      <Text style={styles.miniRouteText} numberOfLines={1}>{activeBooking?.dropoff}</Text>
                    </View>
                  </View>

                  {/* Demo Control Section */}
                  <View style={styles.demoControlSection}>
                    <View style={styles.demoHeaderRow}>
                      <Text style={styles.demoControlTitle}>Demo Controls</Text>
                      <TouchableOpacity 
                        style={[styles.autoPlayBtn, isAutoPlay && styles.autoPlayBtnActive]} 
                        onPress={() => setIsAutoPlay(!isAutoPlay)}
                      >
                        {isAutoPlay ? <Square size={14} color="#FFF" fill="#FFF" /> : <Play size={14} color={COLORS.primary} fill={COLORS.primary} />}
                        <Text style={[styles.autoPlayText, isAutoPlay && styles.autoPlayTextActive]}>
                          {isAutoPlay ? 'Stop Auto-Play' : 'Auto-Play Demo'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                    
                    <View style={styles.demoControlButtonsRow}>
                      <TouchableOpacity style={styles.demoNextBtn} onPress={handleSimulateNext}>
                        <Text style={styles.demoNextBtnText}>
                          {activeBooking?.status === 'accepted' ? 'Simulate Rider Arrived' :
                           activeBooking?.status === 'arriving' ? 'Start Trip' :
                           activeBooking?.status === 'on_trip' ? 'Simulate Destination Arrived' : 'Next Stage'}
                        </Text>
                        <ArrowRight size={16} color="#FFF" />
                      </TouchableOpacity>

                      {activeBooking?.status !== 'completed' && (
                        <TouchableOpacity style={styles.demoCompleteBtn} onPress={() => handleUpdateStatus('completed')}>
                          <Text style={styles.demoCompleteBtnText}>Instant Complete</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                </ScrollView>
              </View>
            </View>
          )}
        </View>
      </Modal>

      {/* Quick Chat Modal */}
      <Modal visible={showChatModal} animationType="slide" transparent>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.chatModalOverlay}>
          <View style={styles.chatContainer}>
            <View style={styles.chatHeader}>
              <View style={styles.chatHeaderInfo}>
                <Text style={styles.chatHeaderTitle}>Chat with {activeBooking?.rider?.name}</Text>
                <Text style={styles.chatHeaderSub}>Verified Byahe Partner</Text>
              </View>
              <TouchableOpacity onPress={() => setShowChatModal(false)}>
                <X size={22} color={COLORS.text} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.chatMessagesList}>
              {chatMessages.map(msg => (
                <View key={msg.id} style={[styles.chatBubble, msg.sender === 'customer' ? styles.chatCustomerBubble : styles.chatRiderBubble]}>
                  <Text style={[styles.chatText, msg.sender === 'customer' ? styles.chatCustomerText : styles.chatRiderText]}>
                    {msg.text}
                  </Text>
                  <Text style={[styles.chatTime, msg.sender === 'customer' ? styles.chatCustomerTime : styles.chatRiderTime]}>
                    {msg.time}
                  </Text>
                </View>
              ))}
            </ScrollView>

            <View style={styles.presetChipsContainer}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
                {presetMessages.map((preset, idx) => (
                  <TouchableOpacity key={idx} style={styles.presetChip} onPress={() => sendChatMessage(preset)}>
                    <Text style={presetChipText}>{preset}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            <View style={styles.chatInputRow}>
              <TextInput
                style={styles.chatTextInput}
                placeholder="Type a message to rider..."
                placeholderTextColor={COLORS.textSecondary}
                value={chatInput}
                onChangeText={setChatInput}
              />
              <TouchableOpacity style={styles.chatSendBtn} onPress={() => sendChatMessage()}>
                <Send size={18} color="#FFF" />
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Mock Call Modal */}
      <Modal visible={showCallModal} animationType="fade" transparent>
        <View style={styles.callModalOverlay}>
          <View style={styles.callModalCard}>
            <View style={styles.callAvatar}>
              <PhoneCall size={32} color="#FFF" />
            </View>
            <Text style={styles.callRiderName}>{activeBooking?.rider?.name}</Text>
            <Text style={styles.callNumber}>{activeBooking?.rider?.phone || '09171234567'}</Text>
            <Text style={styles.callStatusText}>Calling Byahe partner...</Text>

            <View style={styles.callActionsRow}>
              <TouchableOpacity style={styles.hangupBtn} onPress={() => {
                setShowCallModal(false);
                Toast.show({ type: 'info', text1: 'Call Ended', text2: 'Connected successfully with rider' });
              }}>
                <X size={24} color="#FFF" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Post-Ride 5-Star Rating Modal */}
      <Modal visible={showRatingModal} animationType="fade" transparent>
        <View style={styles.ratingOverlay}>
          <View style={styles.ratingModal}>
            <View style={styles.ratingCheckCircle}>
              <CheckCircle2 size={36} color={COLORS.success} />
            </View>
            <Text style={styles.ratingTitle}>Trip Completed!</Text>
            <Text style={styles.ratingSub}>How was your ride with {activeBooking?.rider?.name || 'your rider'}?</Text>
            
            <View style={styles.starsRow}>
              {[1, 2, 3, 4, 5].map(s => (
                <TouchableOpacity key={s} onPress={() => setRating(s)}>
                  <Star size={42} color={s <= rating ? COLORS.warning : COLORS.border} fill={s <= rating ? COLORS.warning : 'transparent'} />
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.feedbackTitle}>Compliments & Feedback</Text>
            <View style={styles.chipsRow}>
              {feedbackChips.map(chip => (
                <TouchableOpacity 
                  key={chip} 
                  style={[styles.chip, selectedFeedback.includes(chip) && styles.activeChip]}
                  onPress={() => toggleFeedback(chip)}
                >
                  <Text style={[styles.chipText, selectedFeedback.includes(chip) && styles.activeChipText]}>{chip}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity style={styles.submitBtn} onPress={handleSubmitRating}>
              <Text style={styles.submitBtnText}>Submit Rating & Review</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.skipBtn} onPress={() => {
              setShowRatingModal(false);
              setActiveBooking(null);
            }}>
              <Text style={styles.skipBtnText}>Skip for now</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  screenHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 20, paddingTop: 40, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  screenTitle: { fontSize: 20, fontWeight: '800', color: COLORS.text },
  newTestBookingBtn: { backgroundColor: '#FFF8EB', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1, borderColor: '#f3a304' },
  newTestBookingText: { color: COLORS.primary, fontSize: 12, fontWeight: '700' },
  listContent: { padding: 16, paddingBottom: 40 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  historyItem: { backgroundColor: COLORS.surface, borderRadius: 16, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: COLORS.border },
  historyHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  historyType: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  historyTypeText: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary },
  statusBadge: { fontSize: 11, fontWeight: '800' },
  historyRoute: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  historyLine: { width: 2, backgroundColor: COLORS.border, borderRadius: 1, marginVertical: 4 },
  historyText: { flex: 1, gap: 4 },
  historyLoc: { fontSize: 14, color: COLORS.text, fontWeight: '500' },
  historyFooter: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 12 },
  historyDate: { fontSize: 12, color: COLORS.textSecondary },
  historyPrice: { fontSize: 16, fontWeight: '800', color: COLORS.primary },
  emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center', marginTop: 100, gap: 16 },
  emptyText: { fontSize: 16, color: COLORS.textSecondary, fontWeight: '600' },

  liveTripContainer: { flex: 1, backgroundColor: COLORS.background },
  searchingContainer: { flex: 1, padding: 32, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.background },
  radarPulse: { position: 'absolute', width: 90, height: 90, borderRadius: 45, backgroundColor: COLORS.primary },
  radarWrapper: { width: 140, height: 140, justifyContent: 'center', alignItems: 'center', marginBottom: 32 },
  radarCenter: { width: 70, height: 70, borderRadius: 35, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center', zIndex: 10, shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 10, elevation: 6 },
  searchingTitle: { fontSize: 22, fontWeight: '800', color: COLORS.text, marginBottom: 10, textAlign: 'center' },
  searchingSub: { fontSize: 14, color: COLORS.textSecondary, textAlign: 'center', marginBottom: 28, lineHeight: 20 },
  searchingRouteCard: { width: '100%', backgroundColor: COLORS.surface, borderRadius: 16, padding: 16, marginBottom: 32, borderWidth: 1, borderColor: COLORS.border, gap: 12 },
  routeRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  routeText: { fontSize: 14, color: COLORS.text, fontWeight: '600', flex: 1 },
  searchingActions: { width: '100%', gap: 12 },
  demoAcceptBtn: { backgroundColor: COLORS.primary, height: 54, borderRadius: 16, justifyContent: 'center', alignItems: 'center', shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 },
  demoAcceptBtnText: { color: '#FFF', fontSize: 15, fontWeight: '800' },
  cancelSearchBtn: { backgroundColor: COLORS.surface, height: 50, borderRadius: 16, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: COLORS.border },
  cancelSearchBtnText: { color: COLORS.error, fontSize: 14, fontWeight: '700' },

  mapContainer: { height: 340, width: '100%', backgroundColor: '#FDF8EE', overflow: 'hidden' },
  mapCloseBtn: { position: 'absolute', top: 44, right: 20, width: 38, height: 38, borderRadius: 19, backgroundColor: '#FFF', justifyContent: 'center', alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 4, elevation: 4, zIndex: 20 },
  
  arrivingPulseBanner: { position: 'absolute', top: 100, alignSelf: 'center', backgroundColor: COLORS.primary, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 25, shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 8, elevation: 6, zIndex: 15 },
  arrivingPulseText: { color: '#FFF', fontWeight: '800', fontSize: 14 },

  statusPillHeader: { position: 'absolute', top: 44, left: 20, right: 74, backgroundColor: '#FFF', borderRadius: 24, paddingVertical: 10, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.15, shadowRadius: 6, elevation: 4, zIndex: 10 },
  statusDot: { width: 10, height: 10, borderRadius: 5 },
  statusPillText: { fontSize: 13, fontWeight: '800', color: COLORS.text, flex: 1 },

  etaBarCard: { position: 'absolute', bottom: 16, left: 16, right: 16, backgroundColor: '#FFF', borderRadius: 16, padding: 14, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.15, shadowRadius: 6, elevation: 4, gap: 10, zIndex: 10 },
  etaInfoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  etaItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  etaText: { fontSize: 14, fontWeight: '800', color: COLORS.text },
  etaDistance: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  progressBarBg: { height: 6, backgroundColor: COLORS.border, borderRadius: 3, overflow: 'hidden' },
  progressBarFill: { height: '100%', backgroundColor: COLORS.primary, borderRadius: 3 },

  bottomRiderSheet: { flex: 1, backgroundColor: COLORS.background, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10, shadowColor: '#000', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.1, shadowRadius: 10, elevation: 10 },
  sheetHandle: { width: 40, height: 4, backgroundColor: COLORS.border, borderRadius: 2, alignSelf: 'center', marginBottom: 16 },
  riderCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.surface, borderRadius: 20, padding: 16, borderWidth: 1, borderColor: COLORS.border, gap: 14, marginBottom: 16 },
  riderAvatar: { width: 60, height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center' },
  riderAvatarText: { fontSize: 24, fontWeight: '800', color: '#FFF' },
  riderDetails: { flex: 1 },
  riderNameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
  riderName: { fontSize: 16, fontWeight: '800', color: COLORS.text },
  verifiedBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.success, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 10, gap: 3 },
  verifiedText: { fontSize: 10, fontWeight: '700', color: '#FFF' },
  riderMotorModel: { fontSize: 13, color: COLORS.textSecondary, marginBottom: 4 },
  plateText: { fontWeight: '700', color: COLORS.text },
  riderRatingRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  riderRatingNum: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  riderActionsCol: { flexDirection: 'row', gap: 8 },
  riderActionCircle: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#FFF', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: COLORS.border, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 2, elevation: 2 },

  routeSummaryBox: { backgroundColor: COLORS.surface, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: COLORS.border, marginBottom: 20, gap: 10 },
  miniRouteRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  miniRouteConnector: { width: 2, height: 12, backgroundColor: COLORS.border, marginLeft: 7 },
  miniRouteText: { fontSize: 13, color: COLORS.text, fontWeight: '600', flex: 1 },

  demoControlSection: { backgroundColor: '#FFF8EB', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#f3a304', gap: 12 },
  demoHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  demoControlTitle: { fontSize: 13, fontWeight: '800', color: '#584630', textTransform: 'uppercase' },
  autoPlayBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 15, borderWidth: 1, borderColor: COLORS.primary, gap: 6 },
  autoPlayBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  autoPlayText: { fontSize: 11, fontWeight: '700', color: COLORS.primary },
  autoPlayTextActive: { color: '#FFF' },
  demoControlButtonsRow: { gap: 10 },
  demoNextBtn: { backgroundColor: COLORS.primary, height: 50, borderRadius: 14, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 4, elevation: 3 },
  demoNextBtnText: { color: '#FFF', fontSize: 14, fontWeight: '800' },
  demoCompleteBtn: { backgroundColor: '#10B981', height: 46, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  demoCompleteBtnText: { color: '#FFF', fontSize: 14, fontWeight: '800' },

  chatModalOverlay: { flex: 1, backgroundColor: COLORS.overlay, justifyContent: 'flex-end' },
  chatContainer: { backgroundColor: COLORS.background, borderTopLeftRadius: 28, borderTopRightRadius: 28, height: '75%', paddingBottom: 24 },
  chatHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 20, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  chatHeaderInfo: { flex: 1 },
  chatHeaderTitle: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  chatHeaderSub: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '600' },
  chatMessagesList: { padding: 16, gap: 12 },
  chatBubble: { maxWidth: '80%', padding: 12, borderRadius: 16, gap: 4 },
  chatCustomerBubble: { backgroundColor: COLORS.primary, alignSelf: 'flex-end', borderBottomRightRadius: 4 },
  chatRiderBubble: { backgroundColor: COLORS.surface, alignSelf: 'flex-start', borderBottomLeftRadius: 4, borderWidth: 1, borderColor: COLORS.border },
  chatText: { fontSize: 14, fontWeight: '500' },
  chatCustomerText: { color: '#FFF' },
  chatRiderText: { color: COLORS.text },
  chatTime: { fontSize: 10, alignSelf: 'flex-end' },
  chatCustomerTime: { color: 'rgba(255,255,255,0.7)' },
  chatRiderTime: { color: COLORS.textSecondary },
  presetChipsContainer: { paddingVertical: 10, borderTopWidth: 1, borderTopColor: COLORS.border },
  presetChip: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 },
  presetChipText: { fontSize: 12, color: COLORS.text, fontWeight: '600' },
  chatInputRow: { flexDirection: 'row', padding: 16, borderTopWidth: 1, borderTopColor: COLORS.border, gap: 10, alignItems: 'center' },
  chatTextInput: { flex: 1, height: 48, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 24, paddingHorizontal: 16, fontSize: 14, color: COLORS.text },
  chatSendBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center' },

  callModalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.9)', justifyContent: 'center', alignItems: 'center' },
  callModalCard: { alignItems: 'center', padding: 32, gap: 16 },
  callAvatar: { width: 80, height: 80, borderRadius: 40, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center', marginBottom: 10, shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.5, shadowRadius: 10, elevation: 8 },
  callRiderName: { fontSize: 26, fontWeight: '800', color: '#FFF' },
  callNumber: { fontSize: 16, color: 'rgba(255,255,255,0.7)', fontWeight: '600' },
  callStatusText: { fontSize: 14, color: COLORS.primary, fontWeight: '700', marginTop: 10, marginBottom: 30 },
  callActionsRow: { flexDirection: 'row', gap: 24 },
  hangupBtn: { width: 64, height: 64, borderRadius: 32, backgroundColor: COLORS.error, justifyContent: 'center', alignItems: 'center', shadowColor: COLORS.error, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 8, elevation: 6 },

  ratingOverlay: { flex: 1, backgroundColor: COLORS.overlay, justifyContent: 'center', alignItems: 'center', padding: 24 },
  ratingModal: { backgroundColor: COLORS.background, borderRadius: 30, padding: 32, width: '100%', alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.25, shadowRadius: 15, elevation: 10 },
  ratingCheckCircle: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#FFF8EB', justifyContent: 'center', alignItems: 'center', marginBottom: 16, borderWidth: 1, borderColor: COLORS.primary },
  ratingTitle: { fontSize: 22, fontWeight: '800', color: COLORS.text, marginBottom: 8 },
  ratingSub: { fontSize: 14, color: COLORS.textSecondary, textAlign: 'center', marginBottom: 24 },
  starsRow: { flexDirection: 'row', gap: 12, marginBottom: 28 },
  feedbackTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text, marginBottom: 14, alignSelf: 'flex-start' },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 32 },
  chip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surface },
  activeChip: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 13, color: COLORS.textSecondary, fontWeight: '600' },
  activeChipText: { color: '#FFF' },
  submitBtn: { backgroundColor: COLORS.primary, width: '100%', height: 54, borderRadius: 16, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  submitBtnText: { color: '#FFF', fontSize: 15, fontWeight: '800' },
  skipBtn: { padding: 8 },
  skipBtnText: { color: COLORS.textSecondary, fontWeight: '600' },
});
