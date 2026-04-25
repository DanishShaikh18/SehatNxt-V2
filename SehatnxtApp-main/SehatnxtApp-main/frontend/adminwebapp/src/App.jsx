import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import AdminLayout from '@/components/layout/AdminLayout';
import Login from '@/pages/Login';
import AdminOverview from '@/pages/dashboard/AdminOverview';
import ApprovalQueue from '@/pages/ApprovalQueue';
import ProfileAudit from '@/pages/ProfileAudit';
import AllClinics from '@/pages/clinics/AllClinics';
import ApprovedPros from '@/pages/staff/ApprovedPros';
import { isAdminSession } from '@/services/authService';

function RootRedirect() {
  return isAdminSession() ? <Navigate to="/admin/queue" replace /> : <Navigate to="/login" replace />;
}

function App() {
  return (
    <Router>
      <Toaster richColors position="top-center" />
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminOverview />} />
          <Route path="queue" element={<ApprovalQueue />} />
          <Route path="audit/:email" element={<ProfileAudit />} />
          <Route path="clinics" element={<AllClinics />} />
          <Route path="professionals" element={<ApprovedPros />} />
        </Route>
        <Route path="/" element={<RootRedirect />} />
        <Route path="*" element={<RootRedirect />} />
      </Routes>
    </Router>
  );
}

export default App;
