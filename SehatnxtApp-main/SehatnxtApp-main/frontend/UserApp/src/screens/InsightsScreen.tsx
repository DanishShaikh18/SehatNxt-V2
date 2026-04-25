import React from 'react';
import { Text, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

/**
 * Insights / Stats Screen Component
 */
const InsightsScreen = () => {
    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: '#F8FAFC', padding: 24 }}>
            <Text style={{ fontSize: 28, fontWeight: '800', color: '#1E293B' }}>Insights</Text>
            <ScrollView showsVerticalScrollIndicator={false} style={{ marginTop: 16 }}>
                <Text style={{ color: '#64748B', fontSize: 15 }}>
                    Analyze your health data and activity here.
                </Text>
            </ScrollView>
        </SafeAreaView>
    );
};

export default InsightsScreen;
