import React from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';

const { width } = Dimensions.get('window');

interface ComingSoonProps {
    title: string;
    subtitle: string;
    image: any;
    color: string;
}

const ComingSoonTemplate = ({ title, subtitle, image, color }: ComingSoonProps) => {
    const navigation = useNavigation();

    return (
        <View style={styles.container}>
            {/* BACK BUTTON */}
            <TouchableOpacity
                style={styles.backBtn}
                onPress={() => navigation.goBack()}
            >
                <Ionicons name="arrow-back" size={24} color="#1E293B" />
            </TouchableOpacity>

            <View style={styles.content}>
                {/* COMING SOON BADGE */}
                <View style={[styles.badge, { backgroundColor: `${color}20` }]}>
                    <Text style={[styles.badgeText, { color: color }]}>COMING SOON</Text>
                </View>

                {/* HERO IMAGE */}
                <Image source={image} style={styles.image} resizeMode="contain" />

                {/* TEXT SECTION */}
                <Text style={styles.title}>{title}</Text>
                <Text style={styles.subtitle}>{subtitle}</Text>

                {/* ACTION BUTTON */}
                <TouchableOpacity
                    style={[styles.mainBtn, { backgroundColor: color }]}
                    onPress={() => navigation.navigate('MainTabs' as never)}
                >
                    <Text style={styles.btnText}>Notify Me When Live</Text>
                </TouchableOpacity>

                <TouchableOpacity onPress={() => navigation.goBack()}>
                    <Text style={styles.secondaryText}>Back to Home</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F8FAFC', // Very soft grey background
        paddingHorizontal: 24,
    },
    backBtn: {
        marginTop: 60,
        width: 44,
        height: 44,
        borderRadius: 12,
        backgroundColor: 'white',
        alignItems: 'center',
        justifyContent: 'center',
        elevation: 2,
    },
    content: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingBottom: 80,
    },
    badge: {
        paddingHorizontal: 16,
        paddingVertical: 6,
        borderRadius: 100,
        marginBottom: 20,
    },
    badgeText: {
        fontSize: 12,
        fontWeight: '900',
        letterSpacing: 1,
    },
    image: {
        width: width * 0.75,
        height: width * 0.75,
        marginBottom: 40,
    },
    title: {
        fontSize: 28,
        fontWeight: '900',
        color: '#0F172A',
        textAlign: 'center',
        marginBottom: 12,
    },
    subtitle: {
        fontSize: 16,
        color: '#64748B',
        textAlign: 'center',
        lineHeight: 24,
        paddingHorizontal: 20,
        marginBottom: 40,
    },
    mainBtn: {
        width: '100%',
        height: 58,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#000',
        shadowOpacity: 0.1,
        shadowRadius: 10,
        elevation: 4,
    },
    btnText: {
        color: 'white',
        fontSize: 16,
        fontWeight: 'bold',
    },
    secondaryText: {
        marginTop: 20,
        color: '#94A3B8',
        fontWeight: '700',
        fontSize: 14,
    }
});

export default ComingSoonTemplate;