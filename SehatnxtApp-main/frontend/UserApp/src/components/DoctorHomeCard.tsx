import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import type { BrowseDoctorWithClinic } from '../services/booking';

type Props = {
  doctor: BrowseDoctorWithClinic;
  onPress: () => void;
  /** Show live-queue hint only when this patient has an active booking with this doctor today. */
  showLiveQueueHint?: boolean;
};

const DoctorHomeCard = ({ doctor, onPress, showLiveQueueHint = false }: Props) => {
  const clinicName = doctor.clinic?.name ?? 'Clinic';
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.88}
      className="bg-white rounded-2xl border border-slate-200 p-4 mb-3 shadow-sm"
    >
      <View className="flex-row items-start">
        {[
          <View key="av" className="w-12 h-12 rounded-full bg-blue-100 items-center justify-center mr-3">
            <Ionicons name="person" size={24} color="#2563EB" />
          </View>,
          <View key="body" className="flex-1">
            <Text className="text-base font-extrabold text-slate-900" numberOfLines={2}>
              {doctor.full_name}
            </Text>
            <Text className="text-sm font-semibold text-blue-600 mt-0.5">{doctor.specialization}</Text>
            {doctor.qualification ? (
              <Text className="text-xs text-slate-600 mt-1 font-medium" numberOfLines={2}>
                {doctor.qualification}
              </Text>
            ) : null}
            <Text className="text-xs text-slate-500 mt-1">
              {doctor.experience_years} yrs experience · {clinicName}
            </Text>
            {showLiveQueueHint ? (
              <View className="flex-row items-center mt-2 self-start px-2 py-1 rounded-lg bg-emerald-50 border border-emerald-200">
                <View className="w-1.5 h-1.5 rounded-full bg-emerald-600 mr-1.5" />
                <Text className="text-[10px] font-extrabold text-emerald-800 tracking-wide">
                  Live queue · your visit
                </Text>
              </View>
            ) : null}
          </View>,
          <Ionicons key="chev" name="chevron-forward" size={20} color="#94A3B8" />,
        ]}
      </View>
    </TouchableOpacity>
  );
};

export default DoctorHomeCard;
