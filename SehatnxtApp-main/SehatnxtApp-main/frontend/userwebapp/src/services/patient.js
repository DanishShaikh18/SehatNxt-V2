import apiService from './api';

export const patientService = {
  getProfile: async () => {
    return apiService.get('/patients/me');
  },

  updateProfile: async (data) => {
    return apiService.put('/patients/me', data);
  },

  getAppointments: async () => {
    return apiService.get('/appointments/me');
  },

  bookAppointment: async (appointmentData) => {
    return apiService.post('/appointments/', appointmentData);
  },

  cancelAppointment: async (appointmentId) => {
    return apiService.put(`/appointments/${appointmentId}/cancel`, {});
  },
};

export default patientService;
