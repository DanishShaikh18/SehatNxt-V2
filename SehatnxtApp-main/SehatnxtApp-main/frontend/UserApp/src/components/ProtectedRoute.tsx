import React, { ReactNode, useEffect } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { Ionicons } from '@expo/vector-icons';

interface ProtectedRouteProps {
  children: ReactNode;
  redirectTo?: string;
  loadingComponent?: ReactNode;
  fallbackComponent?: ReactNode;
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  redirectTo = 'Login',
  loadingComponent,
  fallbackComponent,
}) => {
  const navigation = useNavigation<any>();
  const { isAuthenticated, isLoading, isOAuthHandshakePending } = useAuth();

  useEffect(() => {
    if (!isLoading && !isOAuthHandshakePending && !isAuthenticated) {
      navigation.reset({ index: 0, routes: [{ name: redirectTo }] });
    }
  }, [isAuthenticated, isLoading, isOAuthHandshakePending, navigation, redirectTo]);

  // Show loading spinner while checking authentication
  if (isLoading || isOAuthHandshakePending) {
    if (loadingComponent) {
      return <>{loadingComponent}</>;
    }
    return (
      <View className="flex-1 justify-center items-center bg-white">
        <ActivityIndicator size="large" color="#3B82F6" />
        <Text className="mt-4 text-gray-600">Checking authentication...</Text>
      </View>
    );
  }

  // Show fallback component if not authenticated
  if (!isAuthenticated) {
    if (fallbackComponent) {
      return <>{fallbackComponent}</>;
    }
    return (
      <View className="flex-1 justify-center items-center bg-white px-6">
        <Ionicons name="lock-closed-outline" size={64} color="#9CA3AF" />
        <Text className="text-gray-500 text-xl mt-4 mb-2">Authentication Required</Text>
        <Text className="text-gray-400 text-center mb-6">
          You need to be logged in to access this page
        </Text>
        <TouchableOpacity
          className="bg-blue-500 px-6 py-3 rounded-lg"
          onPress={() => navigation.navigate(redirectTo)}
        >
          <Text className="text-white font-medium">Go to Login</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // User is authenticated, show the protected content
  return <>{children}</>;
};

export default ProtectedRoute;
