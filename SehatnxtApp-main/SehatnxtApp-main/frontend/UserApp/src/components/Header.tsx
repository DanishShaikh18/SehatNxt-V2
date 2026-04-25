import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import React, { useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  TouchableOpacity,
  Text,
  View,
  StyleSheet,
  Dimensions,
  TextInput,
  ActivityIndicator,
  Modal,
  FlatList,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import {
  bookableDoctorFromBrowse,
  clinicSummaryFromBrowse,
  fetchBrowseDoctors,
  type BrowseDoctorWithClinic,
} from '../services/booking';
import { resolveBrowseParams } from '../constants/searchIntents';

const { width, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface HeaderProps {
  scrollY: Animated.Value;
  navigation: any;
}

type PlaceSuggestion = {
  place_id: string;
  description: string;
  /** Set when using expo geocode fallback (skip Google Place Details). */
  latitude?: number;
  longitude?: number;
};

const Header = ({ scrollY, navigation }: HeaderProps) => {
  const insets = useSafeAreaInsets();
  const {
    userLocation,
    locationLabel,
    locationPermissionDenied,
    syncUserLocationFromDevice,
    setManualLocation,
  } = useAuth();

  const [searchQuery, setSearchQuery] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [loading, setLoading] = useState(false);
  const [doctorResults, setDoctorResults] = useState<BrowseDoctorWithClinic[]>([]);
  const [locationSheetVisible, setLocationSheetVisible] = useState(false);
  const [manualResolving, setManualResolving] = useState(false);
  const [locationSearch, setLocationSearch] = useState('');
  const [locationSuggestions, setLocationSuggestions] = useState<PlaceSuggestion[]>([]);
  const [locationSearching, setLocationSearching] = useState(false);
  const sheetTranslateY = useRef(new Animated.Value(460)).current;
  const sheetBackdropOpacity = useRef(new Animated.Value(0)).current;
  const blurSearchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mapsKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY || '';

  const locationLine = useMemo(() => {
    if (locationPermissionDenied) return 'HOME — Turn on location';
    if (userLocation && locationLabel) return `HOME — ${locationLabel}`;
    if (userLocation) return 'HOME — Current location';
    return 'HOME — Select location';
  }, [locationPermissionDenied, userLocation, locationLabel]);

  const openLocationSheet = () => {
    setLocationSheetVisible(true);
    Animated.parallel([
      Animated.timing(sheetBackdropOpacity, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }),
      Animated.timing(sheetTranslateY, {
        toValue: 0,
        duration: 280,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const closeLocationSheet = () => {
    Animated.parallel([
      Animated.timing(sheetBackdropOpacity, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.timing(sheetTranslateY, {
        toValue: 460,
        duration: 240,
        useNativeDriver: true,
      }),
    ]).start(() => setLocationSheetVisible(false));
  };

  const searchPlaces = async (query: string) => {
    setLocationSearch(query);
    const q = query.trim();
    if (q.length < 2) {
      setLocationSuggestions([]);
      return;
    }
    setLocationSearching(true);
    try {
      if (mapsKey) {
        const url =
          `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${encodeURIComponent(q)}` +
          `&key=${mapsKey}&language=en`;
        const response = await fetch(url);
        const json = await response.json();
        if (json.status === 'OK' && Array.isArray(json.predictions) && json.predictions.length > 0) {
          setLocationSuggestions(
            json.predictions.map((item: { place_id: string; description: string }) => ({
              place_id: item.place_id,
              description: item.description,
            }))
          );
          return;
        }
        if (__DEV__) {
          console.warn('[Header] Places autocomplete:', json.status, json.error_message || '');
        }
      }

      // No key, API error, or zero predictions: use OS forward geocoder (works without Google billing).
      const coords = await Location.geocodeAsync(q);
      if (coords.length > 0) {
        setLocationSuggestions(
          coords.slice(0, 10).map((c, i) => ({
            place_id: `expo-geocode-${i}-${c.latitude.toFixed(4)}-${c.longitude.toFixed(4)}`,
            description: q,
            latitude: c.latitude,
            longitude: c.longitude,
          }))
        );
      } else {
        setLocationSuggestions([]);
      }
    } catch (e) {
      if (__DEV__) console.warn('[Header] searchPlaces:', e);
      setLocationSuggestions([]);
    } finally {
      setLocationSearching(false);
    }
  };

  const selectSuggestion = async (item: PlaceSuggestion) => {
    setManualResolving(true);
    try {
      if (typeof item.latitude === 'number' && typeof item.longitude === 'number') {
        let label = item.description;
        try {
          const rev = await Location.reverseGeocodeAsync({
            latitude: item.latitude,
            longitude: item.longitude,
          });
          const a = rev[0];
          if (a) {
            const line1 = [a.streetNumber, a.street].filter(Boolean).join(' ').trim();
            const locality = a.district || a.subregion || a.city || a.region;
            label = [line1 || a.name, locality, a.postalCode].filter(Boolean).join(', ') || label;
          }
        } catch {
          /* keep description */
        }
        setManualLocation(label, item.latitude, item.longitude);
        setLocationSuggestions([]);
        setLocationSearch('');
        closeLocationSheet();
        return;
      }

      if (!mapsKey) return;
      const url =
        `https://maps.googleapis.com/maps/api/place/details/json?place_id=${encodeURIComponent(item.place_id)}` +
        `&fields=geometry/location,name,formatted_address&key=${mapsKey}`;
      const response = await fetch(url);
      const json = await response.json();
      const loc = json?.result?.geometry?.location;
      if (typeof loc?.lat === 'number' && typeof loc?.lng === 'number') {
        setManualLocation(
          json?.result?.formatted_address || json?.result?.name || item.description,
          loc.lat,
          loc.lng
        );
        setLocationSuggestions([]);
        setLocationSearch('');
        closeLocationSheet();
      }
    } finally {
      setManualResolving(false);
    }
  };

  const onUseLiveLocation = async () => {
    setManualResolving(true);
    try {
      const result = await syncUserLocationFromDevice();
      if (!result.ok) {
        Alert.alert(
          result.denied ? 'Location permission' : 'Location unavailable',
          result.denied
            ? 'Allow SehatNxt to use your location in system settings to use your current position.'
            : result.hint || 'Could not read GPS. Enable location services and try again.'
        );
      }
      closeLocationSheet();
    } finally {
      setManualResolving(false);
    }
  };

  const runSearch = async (q: string) => {
    setLoading(true);
    try {
      const resolved = resolveBrowseParams(q, 'All');
      const list = await fetchBrowseDoctors(resolved.q, resolved.specialty);
      setDoctorResults(list.slice(0, 8));
    } catch {
      setDoctorResults([]);
    } finally {
      setLoading(false);
    }
  };

  const filteredResults = useMemo(() => {
    if (searchQuery.trim() === '') return [];
    return doctorResults;
  }, [searchQuery, doctorResults]);

  const headerHeight = scrollY.interpolate({
    inputRange: [0, 80],
    outputRange: [insets.top + 130, insets.top + 70],
    extrapolate: 'clamp',
  });

  const topRowOpacity = scrollY.interpolate({
    inputRange: [0, 50],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  const searchTranslateY = scrollY.interpolate({
    inputRange: [0, 80],
    outputRange: [0, -65],
    extrapolate: 'clamp',
  });

  return (
    <Animated.View style={[
      styles.container,
      { height: headerHeight, paddingTop: insets.top },
      isFocused && { height: SCREEN_HEIGHT, overflow: 'visible', backgroundColor: 'white' }
    ]}>

      {!isFocused && (
        <Animated.View style={[styles.topRow, { opacity: topRowOpacity }]}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={openLocationSheet}
            style={styles.locationTap}
          >
            <Text style={styles.brandName}>SehatNxt in</Text>
            <View style={styles.locationContainer}>
              <Text style={styles.locationText} numberOfLines={1}>
                {locationLine}
              </Text>
              <Ionicons name="chevron-down" size={16} color="white" />
            </View>
          </TouchableOpacity>
        </Animated.View>
      )}

      <Animated.View style={[
        styles.searchContainer,
        {
          transform: [{ translateY: isFocused ? 0 : searchTranslateY }],
          width: width - 32,
          alignSelf: 'center',
          marginTop: isFocused ? 10 : 15
        }
      ]}>
        <View style={[styles.searchInput, isFocused && styles.searchFocused]}>
          <Ionicons name="search" size={20} color={isFocused ? "#4F8CFF" : "#64748B"} />

          <TextInput
            style={styles.textInput}
            placeholder="Search Doctors, Specialties, or Symptoms"
            placeholderTextColor="#94A3B8"
            value={searchQuery}
            onChangeText={(t) => {
              setSearchQuery(t);
              if (t.trim().length >= 2) {
                runSearch(t);
              } else {
                setDoctorResults([]);
              }
            }}
            onFocus={() => {
              if (blurSearchTimeoutRef.current) {
                clearTimeout(blurSearchTimeoutRef.current);
                blurSearchTimeoutRef.current = null;
              }
              setIsFocused(true);
            }}
            onBlur={() => {
              // Delay so a tap on a result row fires onPress before the list unmounts.
              blurSearchTimeoutRef.current = setTimeout(() => setIsFocused(false), 200);
            }}
          />

          {isFocused ? (
            <TouchableOpacity
              onPress={() => {
                if (blurSearchTimeoutRef.current) {
                  clearTimeout(blurSearchTimeoutRef.current);
                  blurSearchTimeoutRef.current = null;
                }
                setSearchQuery('');
                setDoctorResults([]);
                setIsFocused(false);
              }}
            >
              <Text style={{ color: '#64748B', fontWeight: 'bold' }}>Cancel</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {isFocused && searchQuery.trim().length > 0 && (
          <View style={styles.resultsDropdown}>
            {searchQuery.trim().length < 2 ? (
              <Text style={styles.noResultText}>Type at least 2 characters to search doctors.</Text>
            ) : loading ? (
              <ActivityIndicator style={{ marginVertical: 16 }} color="#4F8CFF" />
            ) : filteredResults.length > 0 ? (
              filteredResults.map((item: BrowseDoctorWithClinic) => (
                <TouchableOpacity
                  key={item.id}
                  style={styles.resultItem}
                  onPress={() => {
                    if (blurSearchTimeoutRef.current) {
                      clearTimeout(blurSearchTimeoutRef.current);
                      blurSearchTimeoutRef.current = null;
                    }
                    setIsFocused(false);
                    navigation.navigate('DoctorProfile', {
                      doctor: bookableDoctorFromBrowse(item),
                      clinic: clinicSummaryFromBrowse(item),
                    });
                  }}
                >
                  <View style={styles.resultIcon}>
                    <Ionicons name="person" size={22} color="#4F8CFF" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.resultName}>{item.full_name}</Text>
                    <Text style={styles.resultSub}>
                      {item.specialization}
                      {item.clinic?.name ? ` · ${item.clinic.name}` : ''}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))
            ) : (
              <Text style={styles.noResultText}>No doctors match. Try another keyword.</Text>
            )}
          </View>
        )}
      </Animated.View>

      <Modal transparent visible={locationSheetVisible} onRequestClose={closeLocationSheet}>
        <Animated.View style={[styles.sheetBackdrop, { opacity: sheetBackdropOpacity }]}>
          <TouchableOpacity style={styles.sheetDismissLayer} activeOpacity={1} onPress={closeLocationSheet} />
          <Animated.View style={[styles.sheetCard, { transform: [{ translateY: sheetTranslateY }] }]}>
            <View style={styles.sheetHeaderRow}>
              <Text style={styles.sheetTitle}>Select Location</Text>
              <TouchableOpacity onPress={closeLocationSheet} style={styles.closeBtn}>
                <Ionicons name="close" size={18} color="#64748B" />
              </TouchableOpacity>
            </View>

            <View style={styles.autocompleteWrap}>
              <View style={styles.autocompleteTextInputContainer}>
                <View style={styles.searchIconWrap}>
                  <Ionicons name="search-outline" size={18} color="#94A3B8" />
                </View>
                <TextInput
                  style={styles.autocompleteInput}
                  placeholder="Search for area, street name..."
                  placeholderTextColor="#94A3B8"
                  value={locationSearch}
                  onChangeText={searchPlaces}
                />
              </View>
              {(locationSearching || locationSuggestions.length > 0 || locationSearch.trim().length >= 2) && (
                <View style={styles.autocompleteList}>
                  {locationSearching ? (
                    <ActivityIndicator style={{ marginVertical: 16 }} size="small" color="#3B82F6" />
                  ) : locationSuggestions.length > 0 ? (
                    <FlatList
                      data={locationSuggestions}
                      keyExtractor={(item) => item.place_id}
                      keyboardShouldPersistTaps="handled"
                      renderItem={({ item }) => (
                        <TouchableOpacity style={styles.autocompleteRow} onPress={() => void selectSuggestion(item)}>
                          <Text style={styles.autocompleteDescription}>{item.description}</Text>
                        </TouchableOpacity>
                      )}
                    />
                  ) : (
                    <Text style={styles.autocompleteEmpty}>
                      No places found. Try another area name or use current location.
                    </Text>
                  )}
                </View>
              )}
            </View>

            <TouchableOpacity style={styles.liveLocationRow} onPress={onUseLiveLocation} activeOpacity={0.85}>
              <View style={styles.liveLocationIconWrap}>
                {manualResolving ? (
                  <ActivityIndicator size="small" color="#3B82F6" />
                ) : (
                  <Ionicons name="locate" size={18} color="#3B82F6" />
                )}
              </View>
              <View>
                <Text style={styles.liveLocationLabel}>Use Current Location</Text>
                <Text style={styles.liveLocationSub}>Using GPS</Text>
              </View>
            </TouchableOpacity>
          </Animated.View>
        </Animated.View>
      </Modal>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#4F8CFF',
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 100,
    overflow: 'hidden',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 10,
  },
  brandName: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 12,
    fontWeight: '600',
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  locationText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
    marginRight: 5,
    maxWidth: width * 0.65,
  },
  locationTap: {
    flex: 1,
  },
  searchContainer: {
    zIndex: 101,
  },
  searchInput: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 48,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  searchFocused: {
    borderWidth: 1,
    borderColor: '#4F8CFF',
  },
  textInput: {
    flex: 1,
    marginLeft: 10,
    fontSize: 15,
    color: '#1E293B',
    height: '100%',
  },
  resultsDropdown: {
    backgroundColor: 'white',
    marginTop: 10,
    borderRadius: 12,
    paddingVertical: 8,
    maxHeight: SCREEN_HEIGHT * 0.5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
  },
  resultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  resultIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  resultName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E293B',
  },
  resultSub: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
  },
  noResultText: {
    padding: 20,
    textAlign: 'center',
    color: '#94A3B8',
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.35)',
    justifyContent: 'flex-end',
  },
  sheetDismissLayer: {
    flex: 1,
  },
  sheetCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 48,
    borderTopRightRadius: 48,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
    minHeight: 360,
  },
  sheetHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sheetTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0F172A',
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  autocompleteWrap: {
    zIndex: 50,
  },
  autocompleteTextInputContainer: {
    backgroundColor: '#fff',
    paddingHorizontal: 0,
  },
  autocompleteInput: {
    height: 50,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    color: '#0F172A',
    fontSize: 14,
    paddingLeft: 36,
    paddingRight: 14,
    marginLeft: 0,
    marginRight: 0,
  },
  searchIconWrap: {
    position: 'absolute',
    left: 12,
    top: 16,
    zIndex: 10,
  },
  autocompleteList: {
    borderRadius: 16,
    marginTop: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    maxHeight: 180,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  autocompleteRow: {
    paddingVertical: 11,
    paddingHorizontal: 12,
  },
  autocompleteDescription: {
    color: '#334155',
    fontSize: 13,
    fontWeight: '600',
  },
  autocompleteEmpty: {
    paddingVertical: 14,
    paddingHorizontal: 12,
    color: '#94A3B8',
    fontSize: 13,
    textAlign: 'center',
  },
  liveLocationRow: {
    marginTop: 12,
    borderRadius: 20,
    paddingHorizontal: 6,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  liveLocationIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#EAF1FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveLocationLabel: {
    color: '#3B82F6',
    fontSize: 14,
    fontWeight: '800',
  },
  liveLocationSub: {
    marginTop: 1,
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '600',
  },
});

export default Header;
