import React from 'react';
import { Link } from 'react-router-dom';

const AuthLegalNotice = ({ className = '' }) => (
  <p className={`text-center text-[11px] sm:text-xs leading-relaxed text-slate-500 px-1 ${className}`}>
    By continuing, you agree to our{' '}
    <Link to="/terms" className="text-[#4F8CFF] font-bold hover:underline">
      Terms & Conditions
    </Link>
    {' '}and{' '}
    <Link to="/privacy" className="text-[#4F8CFF] font-bold hover:underline">
      Privacy Policy
    </Link>
    .
  </p>
);

export default AuthLegalNotice;
