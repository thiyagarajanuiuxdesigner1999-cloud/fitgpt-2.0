import { useEffect } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '../src/auth';
import { Loading } from '../src/ui';
import { C } from '../src/theme';

function Gate() {
  const { loading, user } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    const group = segments[0];
    // Plan links that trainers share open for anyone, signed in or not.
    if (group === 'plan') return;
    if (!user) {
      if (group !== '(auth)') router.replace('/(auth)/welcome');
    } else if (!user.onboarded) {
      if (group !== 'onboarding') router.replace('/onboarding');
    } else if (group === '(auth)' || !group) {
      router.replace('/(tabs)');
    }
  }, [loading, user, segments, router]);

  // Tapping a reminder opens the screen it is about.
  useEffect(() => {
    if (Platform.OS === 'web' || !user?.onboarded) return;
    const go = (resp) => { const url = resp?.notification.request.content.data?.url; if (url) router.push(url); };
    Notifications.getLastNotificationResponseAsync().then(go);
    const sub = Notifications.addNotificationResponseReceivedListener(go);
    return () => sub.remove();
  }, [user?.onboarded, router]);

  if (loading) return <Loading />;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg }, animation: 'slide_from_right' }}>
      <Stack.Screen name="workout/[day]" options={{ gestureEnabled: false }} />
      <Stack.Screen name="food-search" options={{ presentation: 'modal' }} />
      <Stack.Screen name="scan" options={{ presentation: 'modal' }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="light" />
        <Gate />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
