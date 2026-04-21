import React, { useCallback, useState } from 'react';
import { isAxiosError } from 'axios';
import { View, Text, StyleSheet, TouchableOpacity, Image, Dimensions, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { getQueue } from '../services/booking';
import type { QueueTokenRow } from '../services/booking';
import { loadQueueTrackingSession } from '../services/queueTrackingStorage';

const { width } = Dimensions.get('window');

function deriveCurrentServing(tokens: QueueTokenRow[]): number | null {
  const inC = tokens.find((t) => t.status === 'in_consultation');
  if (inC) return inC.token_number;
  const arrived = tokens
    .filter((t) => t.status === 'arrived')
    .sort((a, b) => a.token_number - b.token_number);
  if (arrived.length) return arrived[0].token_number;
  return null;
}

const LiveTrackingBar = () => {
  const navigation = useNavigation<any>();
  const [currentServing, setCurrentServing] = useState<number | null>(null);
  const [userToken, setUserToken] = useState<number>(0);
  const [visible, setVisible] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        const s = await loadQueueTrackingSession();
        if (!s || cancelled) {
          setVisible(false);
          return;
        }
        setUserToken(s.myTokenNumber);
        try {
          const q = await getQueue(s.doctorId, s.queueDate);
          if (cancelled) return;
          const mine = q.find(
            (t) => t.token_number === s.myTokenNumber && t.status === 'completed'
          );
          if (mine) {
            setVisible(false);
            return;
          }
          const cur = deriveCurrentServing(q);
          setCurrentServing(cur);
          setVisible(true);
        } catch (e) {
          if (!cancelled) {
            setCurrentServing(null);
            setVisible(false);
          }
          if (__DEV__ && isAxiosError(e)) {
            console.warn('[LiveTrackingBar] getQueue failed', e.response?.status, e.response?.data);
          }
        }
      })();
      return () => {
        cancelled = true;
      };
    }, [])
  );

  if (!visible || userToken <= 0) return null;

  const patientsAhead =
    currentServing != null && userToken > currentServing ? userToken - currentServing : 0;

  if (currentServing != null && userToken < currentServing) return null;

  return (
    <TouchableOpacity
      activeOpacity={0.9}
      style={styles.container}
      onPress={() => navigation.navigate('LiveTracking')}
    >
      <View style={styles.content}>
        {[
          <View key="imageCircle" style={styles.imageCircle}>
            {[
              <Ionicons key="pulse" name="pulse" size={22} color="#0d9c0d" />,
              <View key="liveDot" style={styles.liveDot} />,
            ]}
          </View>,
          <View key="textContainer" style={styles.textContainer}>
            <Text style={styles.mainTitle} numberOfLines={1}>
              {patientsAhead === 0 && currentServing != null && userToken === currentServing
                ? "It's your turn now!"
                : 'Live OPD tracking'}
            </Text>
            <Text style={styles.subTitle} numberOfLines={2}>
              {currentServing != null
                ? `Now serving #${currentServing} · You are #${userToken}${patientsAhead > 0 ? ` (${patientsAhead} before you)` : ''}`
                : `Your token #${userToken} · updating queue`}
            </Text>
          </View>,
          <View key="arrow" style={styles.arrowContainer}>
            {[
              <Text key="viewLabel" style={styles.viewText}>
                VIEW
              </Text>,
              <Ionicons key="chev" name="chevron-forward" size={16} color="white" />,
            ]}
          </View>,
        ]}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: Platform.OS === 'ios' ? 110 : 95,
    alignSelf: 'center',
    width: width * 0.9,
    backgroundColor: '#0d9c0dff',
    borderRadius: 18,
    paddingVertical: 8,
    paddingHorizontal: 12,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    zIndex: 999,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  imageCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'white',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  liveDot: {
    position: 'absolute',
    top: -1,
    right: -1,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#ff4b4b',
    borderWidth: 1.5,
    borderColor: 'white',
  },
  textContainer: {
    flex: 1,
    marginLeft: 12,
  },
  mainTitle: {
    color: 'white',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subTitle: {
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 0,
  },
  arrowContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  viewText: {
    color: 'white',
    fontSize: 10,
    fontWeight: '900',
    marginRight: 2,
  },
});

export default LiveTrackingBar;
