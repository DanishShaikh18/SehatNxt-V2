import apiService, { LoginRequest, RegisterRequest } from './api';

/**
 * Auth Service - Handles authentication API calls
 */
export const authService = {
  /**
   * Login user with credentials
   */
  login: async (credentials: LoginRequest) => {
    return apiService.login(credentials);
  },

  /**
   * Register a new user
   */
  register: async (userData: RegisterRequest) => {
    return apiService.register(userData);
  },

  /**
   * Logout current user
   */
  logout: async () => {
    return apiService.logout();
  },

  /**
   * Get current authenticated user
   */
  getCurrentUser: async () => {
    return apiService.getCurrentUser();
  },

  /**
   * Check if user is authenticated
   */
  isAuthenticated: async () => {
    return apiService.isAuthenticated();
  },
};

export default authService;
