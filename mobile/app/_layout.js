import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { Stack, usePathname, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '../src/auth';
import { Loading, Button } from '../src/ui';
import { installErrorHandlers, reportError, setErrorScreen } from '../src/errors';
import { onWaking } from '../src/api';
import { SafeAreaView } from 'react-native-safe-area-context';
import { C, T } from '../src/theme';

installErrorHandlers();

function Gate() {
  const { loading, user } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => { setErrorScreen(pathname); }, [pathname]);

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

// A small note at the top while the server is starting up, so slow first loads don't look broken.
function WakingBanner() {
  const [on, setOn] = useState(false);
  useEffect(() => onWaking(setOn), []);
  if (!on) return null;
  return (
    <SafeAreaView edges={['top']} pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center', zIndex: 50 }}>
      <View style={{ marginTop: 8, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border }}>
        <Text style={[T.caption, { color: C.text }]}>Waking up FitGPT… this can take up to a minute</Text>
      </View>
    </SafeAreaView>
  );
}

// Shown instead of a blank screen when a screen crashes. The error is reported to the server.
export function ErrorBoundary({ error, retry }) {
  useEffect(() => { reportError(error); }, [error]);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 14 }}>
      <Text style={[T.titleL, { textAlign: 'center' }]}>Something went wrong</Text>
      <Text style={[T.bodyS, { textAlign: 'center' }]}>We've been told about it and will fix it. Your saved data is safe.</Text>
      <Button title="Try again" icon="refresh-cw" onPress={retry} />
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="light" />
        <Gate />
        <WakingBanner />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
