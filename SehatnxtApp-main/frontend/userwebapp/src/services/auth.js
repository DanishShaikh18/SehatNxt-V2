import apiService from './api';

export const authService = {
  login: async (credentials) => {
    return apiService.login(credentials);
  },

  register: async (userData) => {
    return apiService.register(userData);
  },

  logout: async () => {
    return apiService.logout();
  },

  getCurrentUser: async () => {
    return apiService.getCurrentUser();
  },

  isAuthenticated: async () => {
    return apiService.isAuthenticated();
  },
};

export default authService;
