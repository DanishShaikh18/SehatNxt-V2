import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Dimensions, Linking, Alert, Image } from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { APP_ASSETS } from '../constants/assets';
import type { RootStackParamList } from '../navigation/AppNavigator';

const { width } = Dimensions.get('window');
const SOCIAL_LINKS = {
    linkedin: 'https://www.linkedin.com/company/108570200/',
    instagram: 'https://www.instagram.com/sehat.nxt/',
    youtube: 'https://www.youtube.com/@SehatNxt',
};

const openSocialLink = async (url: string) => {
    try {
        // Prefer system browser/app; if this fails in bundled builds, fallback to in-app browser.
        await Linking.openURL(url);
    } catch (error) {
        try {
            await WebBrowser.openBrowserAsync(url);
        } catch (innerError) {
            console.error('Failed to open social link', error, innerError);
            Alert.alert('Error', 'Unable to open this link right now.');
        }
    }
};

const Footer = () => {
    const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
    return (
        <View style={styles.footerContainer}>
            {/* MASSIVE BLINKIT-STYLE TEXT */}
            <View style={styles.massiveTextWrapper}>
                {[
                    <View key="massive-divider" style={styles.divider} />,
                    <Text key="massive-title" style={styles.massiveText}>
                        <Text style={{ color: '#4F8CFF' }}>India&apos;s </Text>
                        <Text style={{ color: '#0d9c0dff' }}>First </Text>
                        <Text style={{ color: '#4a5568' }}>Live OPD Tracking</Text>
                    </Text>,
                ]}
            </View>
            {/* 2. DIVIDER LINE */}
            <View style={styles.divider} />

            <View style={styles.brandContainer}>
                {[
                    <View key="footer-logo" style={styles.logo}>
                        <Image source={APP_ASSETS.logo} style={styles.logoImage} resizeMode="contain" />
                    </View>,
                    <View key="footer-social" style={styles.socialRow}>
                        <TouchableOpacity
                            style={styles.iconBtn}
                            onPress={() => openSocialLink(SOCIAL_LINKS.linkedin)}
                        >
                            <FontAwesome name="linkedin" size={22} color="#495e7cff" />
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={styles.iconBtn}
                            onPress={() => openSocialLink(SOCIAL_LINKS.instagram)}
                        >
                            <FontAwesome name="instagram" size={22} color="#495e7cff" />
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={styles.iconBtn}
                            onPress={() => openSocialLink(SOCIAL_LINKS.youtube)}
                        >
                            <FontAwesome name="youtube-play" size={22} color="#495e7cff" />
                        </TouchableOpacity>
                    </View>,
                ]}
            </View>

            {/* 4. TERMS & PRIVACY (CENTERED) */}
            <View style={styles.legalLinksRow}>
                {[
                    <TouchableOpacity key="terms" onPress={() => navigation.navigate('Terms')}>
                        <Text style={styles.legalText}>Terms</Text>
                    </TouchableOpacity>,
                    <TouchableOpacity key="privacy" onPress={() => navigation.navigate('PrivacyPolicy')}>
                        <Text style={styles.legalText}>Privacy Policy</Text>
                    </TouchableOpacity>,
                ]}
            </View>

            {/* 5. COPYRIGHT & ALL RIGHTS RESERVED (CENTERED) */}
            <View style={styles.copyrightSection}>
                {[
                    <Text key="rights" style={styles.allRightsText}>
                        All rights reserved
                    </Text>,
                    <Text key="copy" style={styles.footerBrandText}>
                        © 2026 SehatNxt
                    </Text>,
                ]}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    footerContainer: {
        backgroundColor: '#FFFFFF',
        paddingHorizontal: 24,
        paddingBottom: 10,
        paddingTop: 10,
    },
    massiveTextWrapper: {
        marginBottom: 10,
    },
    massiveText: {
        fontSize: width * 0.16,
        fontWeight: '900',
        lineHeight: 65,
        letterSpacing: -2,
    },
    divider: {
        height: 1,
        backgroundColor: '#446383ff',
        width: '100%',
        marginBottom: 10,
    },
    brandContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between', // Pushes icons to left, logo to right
        alignItems: 'center',
        marginBottom: 0,
    },
    socialRow: {
        flexDirection: 'row',
        gap: 20,
    },
    logo: {
        width: 150,
        height: 150,
        alignItems: 'center',
        justifyContent: 'center',
    },
    logoImage: {
        width: 300,
        height: 150,
    },
    iconBtn: {
        paddingVertical: 5,
    },
    legalLinksRow: {
        flexDirection: 'row',
        justifyContent: 'center', // Centers the Terms and Privacy links
        gap: 25,                  // Good spacing between the two links
        marginTop: 30,
        marginBottom: 15,
        width: '100%',
    },
    legalText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#64748B',
    },
    copyrightSection: {
        alignItems: 'center',      // Centers the vertical text stack
        width: '100%',
        marginTop: 5,
    },
    allRightsText: {
        fontSize: 12,
        color: '#94A3B8',
        textAlign: 'center',
        marginBottom: 4,
    },
    footerBrandText: {
        fontSize: 12,
        color: '#94A3B8',
        fontWeight: '600',
        textAlign: 'center',
    },
});

export default Footer;