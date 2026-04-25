import apiService from './api';

/**
 * Patient-related API calls.
 * Canonical logged-in identity for this app is FastAPI ``GET /auth/me`` (``public.users``) via
 * ``apiService.getCurrentUser`` after token exchange. Routes below are optional if the backend
 * exposes them; otherwise use queue/appointments + auth/me.
 */
export const patientService = {
  /**
   * Get patient profile
   */
  getProfile: async () => {
    return apiService.get('/patients/me');
  },

  /**
   * Update patient profile
   */
  updateProfile: async (data: Record<string, any>) => {
    return apiService.put('/patients/me', data);
  },

  /**
   * Get patient appointments
   */
  /** Upcoming queue visits (IST date window); requires patient role + Bearer token. */
  getAppointments: async () => {
    return apiService.get('/appointments/me');
  },

  /**
   * Book an appointment
   */
  bookAppointment: async (appointmentData: {
    doctor_id: number;
    slot_time: string;
    type: string;
    chief_complaint: string;
  }) => {
    return apiService.post('/appointments/', appointmentData);
  },

  /**
   * Cancel an appointment
   */
  cancelAppointment: async (appointmentId: number) => {
    return apiService.put(`/appointments/${appointmentId}/cancel`, {});
  },
};

export default patientService;
