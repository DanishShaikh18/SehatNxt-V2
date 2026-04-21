import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const PRIVACY_POLICY_CONTENT = `
SEHAT NXT PRIVACY POLICY
Version V1.0
Effective Date [12 April, 2026]
1. INTRODUCTION
Sehat Nxt values your privacy and is committed to protecting your personal
information.
This Privacy Policy explains how we collect, use, store, and protect your data
when you use the Sehat Nxt platform, including mobile application and website.
By using Sehat Nxt, you consent to the practices described in this Privacy Policy.
2. INFORMATION WE COLLECT
2.1 Personal Information
We may collect the following personal details
Name
Phone number
Email address
Age or date of birth
Gender
Profile details
2.2 Health and Appointment Information
Doctor selected
Clinic selected
Appointment details
Token number and queue position
Consultation and prescription data
2.3 Professional Information for Doctors and Clinics
Doctor qualifications
Medical registration details
Clinic name and address
Supporting verification documents
2.4 Technical Information
Device information
IP address
App usage data
Log data
Crash reports
2.5 Location Information
Approximate location may be collected for clinic discovery and service
improvement
3. HOW WE COLLECT DATA
We collect information when you
Create an account
Book appointments
Use live queue tracking
Join or manage a clinic
Interact with platform features
4. USE OF INFORMATION
We use your information to
Provide appointment booking and token generation
Enable live queue tracking
Facilitate doctor and clinic workflows
Display prescriptions
Improve platform performance
Communicate updates and notifications
Ensure platform security and prevent misuse
5. HEALTH DATA HANDLING
Health-related data may be processed to enable consultation workflows.
Sehat Nxt acts only as a technology platform and does not validate or verify
medical decisions made by doctors.
6. DATA SHARING
We may share your data with
Doctors and clinics for consultation purposes
Authorized clinic staff such as receptionists
Service providers such as payment gateways, cloud providers, and messaging
services
Legal authorities if required by law
We do not sell personal data to third parties.
7. DATA STORAGE AND SECURITY
We implement reasonable security measures to protect your data including
Secure servers
Access control mechanisms
Encryption where applicable
However, no system is completely secure and users acknowledge this risk.
8. DATA RETENTION
We retain your data only as long as necessary for
Providing services
Legal compliance
Operational and audit requirements
Some data may be retained even after account deletion where required by law or
operational necessity
9. USER RIGHTS
Users may request to
Access their data
Update incorrect information
Request account deletion
Certain data may not be deleted if required for legal or operational reasons
10. COOKIES AND TRACKING
We may use cookies and similar technologies to
Improve user experience
Analyze usage patterns
Maintain session data
Users can control cookies through browser settings
11. THIRD PARTY SERVICES
Sehat Nxt may use third-party services for payments, notifications, hosting, and
analytics
We are not responsible for the privacy practices of such third parties
12. CHILDREN
Sehat Nxt is not intended for independent use by minors without guardian
supervision
13. POLICY UPDATES
This Privacy Policy may be updated from time to time
Continued use of the platform means acceptance of updated policy
14. CONTACT
For any privacy-related queries, contact
Email - support@sehatnxt.com
Phone - +91 9627730711
15. CONSENT
By using Sehat Nxt, you acknowledge and agree to this Privacy Policy
END OF DOCUMENT
`;

const PrivacyPolicyScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity style={styles.headerIcon} onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={26} color="white" />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>Privacy Policy</Text>
          <Text style={styles.headerSubtitle}>How we protect your data</Text>
        </View>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <Text style={styles.content}>{PRIVACY_POLICY_CONTENT.trim()}</Text>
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

export default PrivacyPolicyScreen;
