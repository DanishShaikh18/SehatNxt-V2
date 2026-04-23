import physician from '../assets/public/General Physician.png';
import ent from '../assets/public/ENT Specialist.avif.png';
import dermatology from '../assets/public/dermatology.png';
import pediatrics from '../assets/public/baby.png';
import neurology from '../assets/public/Neurologist.png';
import gastro from '../assets/public/Gastroenterologist.png';
import cardiology from '../assets/public/Cardiologist.png';
import orthopedic from '../assets/public/Orthopedic.png';
import gynecology from '../assets/public/gynecology.png';
import pulmonologist from '../assets/public/Pulmonologist.png';
import dentist from '../assets/public/Dentist.png';
import eye from '../assets/public/eye.png';
import cancer from '../assets/public/cancer.png';
import nephrologist from '../assets/public/Nephrologist.png'; // Fallback for Urology

export const specialties = [
  { name: 'Physician', icon: physician },
  { name: 'ENT', icon: ent },
  { name: 'Dermatology', icon: dermatology },
  { name: 'Pediatrics', icon: pediatrics },
  { name: 'Neurology', icon: neurology },
  { name: 'Gastro', icon: gastro },
  { name: 'Cardiology', icon: cardiology },
  { name: 'Orthopedic', icon: orthopedic },
  { name: 'Gynecology', icon: gynecology },
  { name: 'Urologist', icon: nephrologist }, // No urologist image, substituted
  { name: 'Pulmonologist', icon: pulmonologist },
  { name: 'Dentist', icon: dentist },
  { name: 'Eye', icon: eye },
  { name: 'Cancer', icon: cancer },
];