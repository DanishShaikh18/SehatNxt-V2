import React from 'react';
import ComingSoonTemplate from './ComingSoonTemplate';
import labHero from '../assets/public/potr images/lab-tests-hero.png';

export default function LabTestScreen() {
  return (
    <ComingSoonTemplate
      title="Professional Lab Tests at Home"
      subtitle="Certified phlebotomists will collect your samples from the comfort of your home. Launching shortly."
      image={labHero}
      color="#10B981"
    />
  );
}
