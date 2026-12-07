import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from './auth';
import AuthScreen from './screens/AuthScreen';
import JourneyScreen from './screens/JourneyScreen';
import { C } from './theme';

function Root() {
  const { user, loading } = useAuth();
  if (loading)
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.blue }}>
        <ActivityIndicator color="#fff" size="large" />
      </View>
    );
  // Signed-out users see login/register; after sign-up they land straight on the journey planner.
  return user ? <JourneyScreen /> : <AuthScreen />;
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <AuthProvider>
        <Root />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
