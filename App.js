// At the very top, before everything else
import { Buffer } from 'buffer';
global.Buffer = Buffer;

import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Provider as PaperProvider, MD3LightTheme } from 'react-native-paper';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import ErrorBoundary from './src/components/ErrorBoundary';

import { AppProvider, useApp } from './src/context/AppContext';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import LoginScreen from './src/screens/LoginScreen';
import HomeScreen from './src/screens/HomeScreen';
import ImportExcelScreen from './src/screens/ImportExcelScreen';
import ScannerScreen from './src/screens/ScannerScreen';
import DashboardScreen from './src/screens/DashboardScreen';
import StudentResultScreen from './src/screens/StudentResultScreen';
import ScanHistoryScreen from './src/screens/ScanHistoryScreen';
import { COLORS } from './src/utils/theme';


const Stack = createStackNavigator();

const paperTheme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: COLORS.primary,
    secondary: COLORS.accent,
  },
};

export default function App() {
  return (
    <ErrorBoundary>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          <PaperProvider theme={paperTheme}>
            <AuthProvider>
              <AuthGate />
            </AuthProvider>
          </PaperProvider>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </ErrorBoundary>
  );
}

function AuthGate() {
  const { session, loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (!session) return <LoginScreen />;

  return (
    <AppProvider>
      <Application />
    </AppProvider>
  );
}

function Application() {
  const { isReady, initializationError, reloadStudents } = useApp();

  if (!isReady) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={{ marginTop: 12 }}>Opening local student database…</Text>
      </View>
    );
  }

  if (initializationError) {
    const requiresNativeBuild = [
      'NATIVE_SQLITE_UNAVAILABLE',
      'SQLCIPHER_UNAVAILABLE',
      'SECURE_STORAGE_UNAVAILABLE',
    ].includes(initializationError.code);
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Text style={{ fontSize: 18, fontWeight: '700', textAlign: 'center' }}>
          Local data could not be opened.
        </Text>
        <Text style={{ marginTop: 8, textAlign: 'center' }}>
          {requiresNativeBuild
            ? 'This app requires the JainCertScanner Android build with encrypted storage. Expo Go and older app builds are not supported.'
            : initializationError.message}
        </Text>
        {requiresNativeBuild ? (
          <Text style={{ marginTop: 12, textAlign: 'center', fontWeight: '600' }}>
            Install the latest APK, then open JainCertScanner again.
          </Text>
        ) : (
          <Text style={{ marginTop: 8, textAlign: 'center' }}>
            Your records were not changed. You can safely retry.
          </Text>
        )}
        <TouchableOpacity
          accessibilityRole="button"
          onPress={reloadStudents}
          style={{ marginTop: 20, paddingHorizontal: 20, paddingVertical: 12, backgroundColor: COLORS.primary, borderRadius: 10 }}
        >
          <Text style={{ color: COLORS.white, fontWeight: '700' }}>
            {requiresNativeBuild ? 'Check Again' : 'Retry'}
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator initialRouteName="Home" screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Home" component={HomeScreen} />
        <Stack.Screen name="ImportExcel" component={ImportExcelScreen} />
        <Stack.Screen
          name="Scanner"
          component={ScannerScreen}
          options={{ animation: 'slide_from_bottom' }}
        />
        <Stack.Screen name="Dashboard" component={DashboardScreen} />
        <Stack.Screen name="StudentResult" component={StudentResultScreen} />
        <Stack.Screen name="ScanHistory" component={ScanHistoryScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
