import React, { useEffect, useRef } from 'react';
import { Animated, View, StyleSheet, Dimensions, Text, Image } from 'react-native';
import { APP_ASSETS } from '../constants/assets';

const { width } = Dimensions.get('window');

interface SplashScreenProps {
  onAnimationFinished: () => void;
}

const SplashScreen = ({ onAnimationFinished }: SplashScreenProps) => {
  // 🔹 Animation Refs
  const logoFade = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0.3)).current;
  const contentFade = useRef(new Animated.Value(0)).current; // For divider and text
  const textSlide = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    Animated.sequence([
      // 1. Logo "Pops"
      Animated.parallel([
        Animated.timing(logoFade, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.spring(logoScale, {
          toValue: 1,
          friction: 4,
          tension: 40,
          useNativeDriver: true,
        }),
      ]),
      // 2. Divider and Text fade & slide together
      Animated.parallel([
        Animated.timing(contentFade, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.timing(textSlide, {
          toValue: 0,
          duration: 600,
          useNativeDriver: true,
        }),
      ]),
    ]).start();

    const timer = setTimeout(() => {
      onAnimationFinished();
    }, 3000);

    return () => clearTimeout(timer);
  }, []);

  return (
    <View style={styles.container}>
      {/* 🔹 LOGO SECTION */}
      <Animated.View
        style={{
          opacity: logoFade,
          transform: [{ scale: logoScale }],
          width: width * 0.90, // Your specific width
          height: 300,         // Your specific height
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <View style={styles.logoBox}>
          <Image source={APP_ASSETS.logo} style={styles.logoImage} resizeMode="contain" />
        </View>
      </Animated.View>

      {/* 🔹 DIVIDER & TEXT SECTION */}
      <Animated.View
        style={{
          opacity: contentFade,
          transform: [{ translateY: textSlide }],
          width: '85%',
          alignItems: 'center',
          marginTop: -5, // Hugs the logo area
        }}
      >
        {/* THE DIVIDER */}
        <View style={styles.divider} />

        {/* THE TEXT */}
        <Text style={styles.massiveText}>
          <Text style={{ color: '#4F8CFF' }}>India's </Text>
          <Text style={{ color: '#0d9c0dff' }}>First </Text>
          {"\n"}
          <Text style={styles.trackingText}>Live OPD Tracking</Text>
        </Text>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoBox: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImage: {
    width: width * 0.85,
    height: 180,
  },
  divider: {
    height: 2,
    backgroundColor: '#E2E8F0', // Premium light slate divider
    width: '60%',              // Doesn't touch edges, looks cleaner
    marginBottom: 15,          // Spacing between line and text
    borderRadius: 2,
  },
  massiveText: {
    fontSize: 34,
    fontWeight: '900',
    textAlign: 'center',
    lineHeight: 40,
    letterSpacing: -1.5,
  },
  trackingText: {
    color: '#334155',
    fontSize: 32,
    fontWeight: '900',
  },
});

export default SplashScreen;