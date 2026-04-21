import React from 'react';
import ComingSoonTemplate from '../components/ComingSoonTemplate';
import { APP_ASSETS } from '../constants/assets';

const MedicineScreen = () => (
  <ComingSoonTemplate 
    title="Medicines Delivered in Minutes"
    subtitle="We are partnering with your local pharmacies to bring healthcare to your doorstep. Stay tuned!"
    image={APP_ASSETS.medicine}
    color="#4F8CFF" 
  />
);

export default MedicineScreen;