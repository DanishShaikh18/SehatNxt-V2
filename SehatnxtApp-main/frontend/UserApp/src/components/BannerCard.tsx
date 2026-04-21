import React from 'react';
import { Image, Text, TouchableOpacity, View, Dimensions, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { APP_ASSETS } from '../constants/assets';

const { width } = Dimensions.get('window');

interface BannerCardProps {
  /** Optional override; default is Find Doctors tab. */
  onPress?: () => void;
}

const BannerCard = ({ onPress }: BannerCardProps) => {
  const navigation = useNavigation<any>();

  const goToDoctors = () => {
    navigation.navigate('Doctors');
  };

  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={onPress ?? goToDoctors}
      accessibilityRole="button"
      accessibilityLabel="In-hospital consultation, find doctors"
      className="bg-[#F3E8FF] rounded-[32px] px-6 pt-10 pb-6 self-center w-[94%] overflow-hidden"
      style={styles.cardShadow}
    >
      <View className="flex-row items-center justify-between">
        <View style={{ flex: 0.65 }} className="justify-center z-10">
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            className="text-black text-2xl font-extrabold mb-4"
          >
            In-Hospital Consultation
          </Text>

          <View className="bg-[#3B82F6] px-6 py-3 rounded-2xl self-start shadow-sm">
            <Text className="text-white text-base font-bold text-center">Book Now</Text>
          </View>

          <View className="flex-row items-center mt-4 px-2 py-1 rounded-xl bg-[#DCFCE7] self-start">
            <View className="w-2 h-2 bg-[#16A34A] rounded-full mr-2" />
            <Text className="text-[10px] font-bold text-[#166534] tracking-widest">
              LIVE TRACKING
            </Text>
          </View>
        </View>

        <View style={styles.imageContainer}>
          <Image
            source={APP_ASSETS.doctorBanner}
            style={{
              width: width * 0.48,
              height: width * 0.48,
              borderBottomLeftRadius: 32,
              borderBottomRightRadius: 32,
            }}
            resizeMode="contain"
          />
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  cardShadow: {
    minHeight: 180,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
  },
  imageContainer: {
    position: 'absolute',
    right: -50,
    bottom: -36,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
});

export default BannerCard;
