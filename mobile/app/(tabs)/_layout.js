import { Tabs } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { C, GRAD } from '../../src/theme';

const icon = (name) => ({ color, size }) => <Feather name={name} color={color} size={size - 2} />;

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.accent,
        tabBarInactiveTintColor: C.text3,
        tabBarStyle: { backgroundColor: C.surface, borderTopColor: C.border, height: 84, paddingTop: 8 },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '500' },
        sceneStyle: { backgroundColor: C.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: icon('home') }} />
      <Tabs.Screen name="train" options={{ title: 'Train', tabBarIcon: icon('activity') }} />
      <Tabs.Screen
        name="coach"
        options={{
          title: 'Coach',
          tabBarIcon: () => (
            <LinearGradient colors={GRAD} style={{ width: 54, height: 54, borderRadius: 27, marginTop: -22, alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: C.bg }}>
              <Feather name="zap" size={24} color={C.onAccent} />
            </LinearGradient>
          ),
        }}
      />
      <Tabs.Screen name="nutrition" options={{ title: 'Nutrition', tabBarIcon: icon('coffee') }} />
      <Tabs.Screen name="progress" options={{ title: 'Progress', tabBarIcon: icon('bar-chart-2') }} />
    </Tabs>
  );
}

