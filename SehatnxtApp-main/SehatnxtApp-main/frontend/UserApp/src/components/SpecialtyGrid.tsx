import { useState } from 'react';
import { Dimensions, Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SPECIALTY_ICONS } from '../constants/assets';

const { width } = Dimensions.get('window');
// 🔹 Note: Names here must be "roots" (e.g., "Cardio" matches Cardiology & Cardiologist)
const specialties = [
  { name: 'Physician', icon: SPECIALTY_ICONS.physician },
  { name: 'ENT', icon: SPECIALTY_ICONS.ent },
  { name: 'Dermatology', icon: SPECIALTY_ICONS.dermatology },
  { name: 'Pediatrics', icon: SPECIALTY_ICONS.pediatrics },
  { name: 'Neurology', icon: SPECIALTY_ICONS.neurology },
  { name: 'Gastro', icon: SPECIALTY_ICONS.gastro },
  { name: 'Cardiology', icon: SPECIALTY_ICONS.cardiology },
  { name: 'Orthopedic', icon: SPECIALTY_ICONS.orthopedic },
  { name: 'Gynecology', icon: SPECIALTY_ICONS.gynecology },
  { name: 'Urologist', icon: SPECIALTY_ICONS.nephrologist },
  { name: 'Sexologist', icon: SPECIALTY_ICONS.sexologist },
  { name: 'Nephrologist', icon: SPECIALTY_ICONS.nephrologist },
  { name: 'Pulmonologist', icon: SPECIALTY_ICONS.pulmonologist },
  { name: 'Dentist', icon: SPECIALTY_ICONS.dentist },
  { name: 'Eye', icon: SPECIALTY_ICONS.eye },
  { name: 'Diabetologist', icon: SPECIALTY_ICONS.diabetologist },
  { name: 'Cancer', icon: SPECIALTY_ICONS.cancer },
];

const SpecialtyItem = ({ name, icon, isSelected, onPress }: any) => (
  <TouchableOpacity activeOpacity={0.7} style={styles.itemContainer} onPress={onPress}>
    <View style={[
      styles.circle,
      {
        backgroundColor: isSelected ? '#F0F7FF' : '#FFFFFF',
        borderWidth: isSelected ? 2.5 : 1,
        borderColor: isSelected ? '#4F8CFF' : '#F1F5F9',
        elevation: isSelected ? 4 : 0,
      }
    ]}>
      <Image source={icon} style={styles.iconImage} />
    </View>
    <Text style={[
      styles.label,
      {
        fontWeight: isSelected ? '800' : '500',
        color: isSelected ? '#4F8CFF' : '#1E293B',
      }
    ]}>
      {name}
    </Text>
  </TouchableOpacity>
);

type SpecialtyGridProps = {
  selected?: string;
  /** Called when a specialty is chosen. Omit on Home if you only need navigation from parent. */
  onSelect?: (name: string) => void;
};

const SpecialtyGrid = ({ selected = 'All', onSelect }: SpecialtyGridProps) => {
  const [showAll, setShowAll] = useState(false);
  const displayedItems = showAll ? specialties : specialties.slice(0, 8);

  const handleSpecialtyPress = (name: string) => {
    const nextSelection = selected === name ? 'All' : name;
    onSelect?.(nextSelection);
  };

  return (
    <View style={styles.gridContainer}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Most searched specialties</Text>
        <TouchableOpacity onPress={() => setShowAll(!showAll)}>
          <Text style={styles.seeAllText}>{showAll ? 'Show less' : 'See all'}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.grid}>
        {displayedItems.map((item, index) => (
          <SpecialtyItem
            key={index}
            name={item.name}
            icon={item.icon}
            isSelected={selected === item.name}
            onPress={() => handleSpecialtyPress(item.name)}
          />
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  gridContainer: { paddingHorizontal: 16, marginTop: 20, backgroundColor: '#F0F2F5' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#1E293B' },
  seeAllText: { fontSize: 14, fontWeight: '600', color: '#3B82F6' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start' },
  itemContainer: { width: (width - 32) / 4, alignItems: 'center', marginBottom: 18 },
  circle: {
    width: 70, height: 70, alignItems: 'center', justifyContent: 'center',
    borderRadius: 35, marginBottom: 8, shadowColor: '#4F8CFF', shadowRadius: 8,
  },
  iconImage: { width: 50, height: 50, resizeMode: 'contain' },
  label: { fontSize: 11, textAlign: 'center', lineHeight: 14 }
});

export default SpecialtyGrid;