import React from 'react';
import ComingSoonTemplate from './ComingSoonTemplate';
import medicineHero from '../assets/public/potr images/medicines-hero.png';

export default function MedicineScreen() {
  return (
    <ComingSoonTemplate
      title="Medicines Delivered in Minutes"
      subtitle="We are partnering with your local pharmacies to bring healthcare to your doorstep. Stay tuned!"
      image={medicineHero}
      color="#4F8CFF"
    />
  );
}
