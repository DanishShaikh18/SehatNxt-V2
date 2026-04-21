import { Ionicons } from '@expo/vector-icons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import AppointmentsScreen from '../screens/AppointmentsScreen';
import DoctorsScreen from '../screens/DoctorsScreen';
import HomeScreen from '../screens/HomeScreen';
import ProfileScreen from '../screens/ProfileScreen';

export type MainTabParamList = {
  Home: undefined;
  Doctors:
    | {
        initialSpecialty?: string;
        initialSearch?: string;
      }
    | undefined;
  Appointments: undefined;
  Profile: undefined;
};

const Tab = createBottomTabNavigator<MainTabParamList>();

// Updated mapping to support both 'active' and 'inactive' icon states
const TAB_ICONS: Record<keyof MainTabParamList, { active: any; inactive: any }> = {
  Home: { active: 'home', inactive: 'home-outline' },
  Doctors: { active: 'medkit', inactive: 'medkit-outline' },
  Appointments: { active: 'calendar', inactive: 'calendar-outline' },
  Profile: { active: 'person', inactive: 'person-outline' },
};

export default function MainTabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: '#3B82F6', // Branded Blue
        tabBarInactiveTintColor: '#94A3B8',
        tabBarLabelStyle: styles.tabBarLabel,
        tabBarStyle: styles.tabBarStyle,
        // Centering the icons and labels
        tabBarItemStyle: {
          paddingVertical: 8,
        },
        tabBarIcon: ({ focused, color, size }) => {
          const iconName = focused
            ? TAB_ICONS[route.name].active
            : TAB_ICONS[route.name].inactive;

          return <Ionicons name={iconName} size={24} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: 'Home' }} />
      <Tab.Screen name="Doctors" component={DoctorsScreen} options={{ title: 'Find Doctors' }} />
      <Tab.Screen name="Appointments" component={AppointmentsScreen} options={{ title: 'Appointments' }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: 'Profile' }} />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  tabBarStyle: {
    position: 'absolute', // Makes it float
    backgroundColor: '#FFFFFF',
    borderTopWidth: 0, // Remove the flat line

    // Bottom Margin and Side Padding for the "Floating" look
    bottom: Platform.OS === 'ios' ? 25 : 15,
    marginHorizontal: 16,

    // Sizing and Shape
    height: 72,
    borderRadius: 24,

    // Shadow for depth
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 8, // Android shadow
  },
  tabBarLabel: {
    fontSize: 11,
    fontWeight: '700',
    marginBottom: Platform.OS === 'ios' ? 0 : 4,
  },
});