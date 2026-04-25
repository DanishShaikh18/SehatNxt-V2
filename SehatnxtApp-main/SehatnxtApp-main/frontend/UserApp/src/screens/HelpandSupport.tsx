import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const HELP_SUPPORT_CONTENT = `
SEHAT NXT HELP & SUPPORT
Version V1.0
Effective Date [12 April, 2026]

CONTACT US
Phone
+91 9627730711
Email
support@sehatnxt.com
Use your device phone or mail app to call or write us — we typically respond within one business day.

FREQUENTLY ASKED QUESTIONS
How do I book a queue token?
Search for your doctor or clinic on the home screen and use the booking flow to get a token. Your live queue position appears on the tracking screen.

What if I am late for my turn?
Contact the clinic or our support number as soon as possible so staff can try to adjust your place in the queue.

Can I cancel my token?
You may cancel from your appointments or token flow where the app allows it, before your turn is called.

PLATFORM ROLE
Sehat Nxt helps with booking and queue visibility. Clinical decisions remain with your doctor and clinic.

EMERGENCY
Sehat Nxt is a queue and booking platform, not an emergency service. For a medical emergency, contact your nearest hospital or local emergency number immediately.

END OF DOCUMENT
`;

const HelpSupport: React.FC = () => {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity style={styles.headerIcon} onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={26} color="white" />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>Help & Support</Text>
          <Text style={styles.headerSubtitle}>Contact & FAQs</Text>
        </View>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <Text style={styles.content}>{HELP_SUPPORT_CONTENT.trim()}</Text>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    backgroundColor: '#4F8CFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 25,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    elevation: 8,
    shadowColor: '#4F8CFF',
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  headerIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleContainer: { alignItems: 'center' },
  headerTitle: { fontSize: 20, fontWeight: '900', color: 'white' },
  headerSubtitle: { fontSize: 11, color: 'rgba(255,255,255,0.8)', fontWeight: '600' },
  scrollContent: { padding: 20, paddingBottom: 80 },
  content: {
    fontSize: 14,
    lineHeight: 22,
    color: '#334155',
    backgroundColor: 'white',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
  },
});

export default HelpSupport;
