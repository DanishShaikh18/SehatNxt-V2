import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Image } from 'react-native';
import { DrawerContentScrollView, DrawerItemList } from '@react-navigation/drawer';
import { Ionicons } from '@expo/vector-icons';
import { APP_ASSETS } from '../constants/assets';

const Sidebar = (props: any) => {
    return (
        <View style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
            <DrawerContentScrollView {...props}>
                {/* LOGO SECTION */}
                <View style={styles.header}>
                    <View style={styles.logo}>
                        <Image source={APP_ASSETS.logo} style={styles.logoImage} resizeMode="contain" />
                    </View>
                    <Text style={styles.tagline}>Your Health, Our Priority</Text>
                </View>

                <View style={styles.divider} />

                {/* NAVIGATION ITEMS */}
                <DrawerItemList {...props} />

                {/* CUSTOM EXTRA LINKS */}
                <TouchableOpacity style={styles.customLink}>
                    <Ionicons name="shield-checkmark-outline" size={22} color="#475569" />
                    <Text style={styles.linkText}>Verified Doctors</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.customLink}>
                    <Ionicons name="help-circle-outline" size={22} color="#475569" />
                    <Text style={styles.linkText}>Support Center</Text>
                </TouchableOpacity>
            </DrawerContentScrollView>

            {/* LOGOUT AT BOTTOM */}
            <TouchableOpacity style={styles.logoutBtn}>
                <Ionicons name="log-out-outline" size={22} color="#EF4444" />
                <Text style={styles.logoutText}>Sign Out</Text>
            </TouchableOpacity>
        </View>
    );
};

const styles = StyleSheet.create({
    header: {
        padding: 20,
        alignItems: 'center',
        backgroundColor: '#F8FAFC',
        marginBottom: 10,
    },
    logo: {
        width: 150,
        height: 60,
        alignItems: 'center',
        justifyContent: 'center',
    },
    logoImage: {
        width: 150,
        height: 60,
    },
    tagline: {
        fontSize: 12,
        color: '#64748B',
        marginTop: 5,
        fontWeight: '600',
    },
    divider: {
        height: 1,
        backgroundColor: '#E2E8F0',
        marginHorizontal: 20,
        marginVertical: 10,
    },
    customLink: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 18,
        marginHorizontal: 10,
    },
    linkText: {
        marginLeft: 15,
        fontSize: 15,
        fontWeight: '600',
        color: '#334155',
    },
    logoutBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 25,
        borderTopWidth: 1,
        borderTopColor: '#F1F5F9',
    },
    logoutText: {
        marginLeft: 15,
        fontSize: 15,
        fontWeight: 'bold',
        color: '#EF4444',
    }
});

export default Sidebar;