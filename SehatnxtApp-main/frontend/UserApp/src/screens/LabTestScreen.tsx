import React from 'react';
import ComingSoonTemplate from '../components/ComingSoonTemplate';
import { APP_ASSETS } from '../constants/assets';

const LabTestScreen = () => (
  <ComingSoonTemplate 
    title="Professional Lab Tests at Home"
    subtitle="Certified phlebotomists will collect your samples from the comfort of your home. Launching shortly."
    image={APP_ASSETS.labtest}
    color="#10B981" 
  />
);

export default LabTestScreen;