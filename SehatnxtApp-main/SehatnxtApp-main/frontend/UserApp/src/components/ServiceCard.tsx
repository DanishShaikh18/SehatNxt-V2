import React from 'react';
import { Image, ImageSourcePropType, Text, TouchableOpacity } from 'react-native';

interface ServiceCardProps {
  title: string;
  subtitle: string;
  image: ImageSourcePropType;
  onPress?: () => void;
}

const ServiceCard: React.FC<ServiceCardProps> = ({
  title,
  subtitle,
  image,
  onPress
}) => {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.85}
      style={{
        flex: 1,
        backgroundColor: '#F1F5F9', // 🔥 same light bg like SS
        borderRadius: 24,
        paddingVertical: 22,
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 160,

        // soft shadow
        shadowColor: '#000',
        shadowOpacity: 0.04,
        shadowRadius: 8,
        elevation: 3,
      }}
    >
      {/* IMAGE */}
      <Image
        source={image}
        style={{
          width: 85,   // 🔥 bigger image
          height: 85,
          marginBottom: 14
        }}
        resizeMode="contain"
      />

      {/* TITLE */}
      <Text
        style={{
          fontSize: 17,
          fontWeight: '700',
          color: '#1E293B',
        }}
      >
        {title}
      </Text>

      {/* SUBTITLE */}
      <Text
        style={{
          fontSize: 13,
          color: '#64748B',
          marginTop: 4
        }}
      >
        {subtitle}
      </Text>
    </TouchableOpacity>
  );
};

export default ServiceCard;