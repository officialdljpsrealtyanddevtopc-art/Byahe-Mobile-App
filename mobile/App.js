import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, View, Text, Animated, Dimensions } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { StatusBar } from 'expo-status-bar';
import Toast from 'react-native-toast-message';
import { Bike, History, UserCog, Map as MapIcon, ShieldCheck } from 'lucide-react-native';

import BookingScreen from './src/BookingScreen';
import TripAndHistory from './src/TripAndHistory';
import RidersDemoScreen from './src/RidersDemoScreen';

const { width } = Dimensions.get('window');
const Tab = createBottomTabNavigator();

const COLORS = {
  primary: '#f3a304',
  secondary: '#584630',
  surface: '#FFF8EB',
  text: '#584630',
  textSecondary: '#787878',
  border: '#9e9e9e',
};

const toastConfig = {
  success: ({ text1, text2 }) => (
    <View style={styles.toastContainer}>
      <View style={[styles.toastAccent, { backgroundColor: '#10B981' }]} />
      <View style={styles.toastContentBox}>
        <Text style={styles.toastTitle}>{text1}</Text>
        {text2 ? <Text style={styles.toastSub}>{text2}</Text> : null}
      </View>
    </View>
  ),
  error: ({ text1, text2 }) => (
    <View style={styles.toastContainer}>
      <View style={[styles.toastAccent, { backgroundColor: '#EF4444' }]} />
      <View style={styles.toastContentBox}>
        <Text style={styles.toastTitle}>{text1}</Text>
        {text2 ? <Text style={styles.toastSub}>{text2}</Text> : null}
      </View>
    </View>
  ),
  info: ({ text1, text2 }) => (
    <View style={styles.toastContainer}>
      <View style={[styles.toastAccent, { backgroundColor: '#f3a304' }]} />
      <View style={styles.toastContentBox}>
        <Text style={styles.toastTitle}>{text1}</Text>
        {text2 ? <Text style={styles.toastSub}>{text2}</Text> : null}
      </View>
    </View>
  ),
};

export default function App() {
  const [isReady, setIsReady] = useState(false);
  const progressAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Animate loading bar
    Animated.timing(progressAnim, {
      toValue: 1,
      duration: 1600,
      useNativeDriver: false,
    }).start();

    // Hide splash after 1.8s
    const timer = setTimeout(() => {
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start(() => {
        setIsReady(true);
      });
    }, 1800);

    return () => clearTimeout(timer);
  }, []);

  if (!isReady) {
    return (
      <Animated.View style={[styles.splashContainer, { opacity: fadeAnim }]}>
        <StatusBar style="light" />
        <View style={styles.splashContent}>
          <View style={styles.logoBadge}>
            <Bike size={56} color="#f3a304" />
          </View>
          <Text style={styles.splashTitle}>BYAHE</Text>
          <Text style={styles.splashTagline}>Mabilis. Ligtas. Sigurado.</Text>
          
          <View style={styles.progressBarContainer}>
            <Animated.View 
              style={[
                styles.progressBarFill, 
                {
                  width: progressAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0%', '100%']
                  })
                }
              ]} 
            />
          </View>
        </View>
      </Animated.View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <NavigationContainer>
        <Tab.Navigator
          screenOptions={({ route }) => ({
            tabBarIcon: ({ color, size }) => {
              if (route.name === 'Book') return <MapIcon size={size} color={color} />;
              if (route.name === 'Activity') return <History size={size} color={color} />;
              if (route.name === 'Riders') return <UserCog size={size} color={color} />;
            },
            tabBarActiveTintColor: COLORS.primary,
            tabBarInactiveTintColor: COLORS.textSecondary,
            tabBarStyle: {
              height: 60,
              paddingBottom: 10,
              paddingTop: 5,
              borderTopWidth: 1,
              borderTopColor: COLORS.border,
              backgroundColor: '#FFFFFF',
            },
            headerShown: false,
          })}
        >
          <Tab.Screen name="Book" component={BookingScreen} />
          <Tab.Screen name="Activity" component={TripAndHistory} />
          <Tab.Screen name="Riders" component={RidersDemoScreen} />
        </Tab.Navigator>
      </NavigationContainer>
      <StatusBar style="auto" />
      <Toast config={toastConfig} topOffset={50} />
    </View>
  );
}

const styles = StyleSheet.create({
  splashContainer: {
    flex: 1,
    backgroundColor: '#584630',
    justifyContent: 'center',
    alignItems: 'center',
  },
  splashContent: {
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  logoBadge: {
    width: 100,
    height: 100,
    borderRadius: 30,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 10,
  },
  splashTitle: {
    fontSize: 42,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 4,
    marginBottom: 8,
  },
  splashTagline: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFF8EB',
    letterSpacing: 1,
    marginBottom: 48,
  },
  progressBarContainer: {
    width: width * 0.6,
    height: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#f3a304',
    borderRadius: 3,
  },
  toastContainer: {
    width: width - 32,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#9e9e9e',
  },
  toastAccent: {
    width: 6,
    height: '100%',
  },
  toastContentBox: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  toastTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#584630',
  },
  toastSub: {
    fontSize: 12,
    color: '#787878',
    marginTop: 2,
    fontWeight: '500',
  },
});
