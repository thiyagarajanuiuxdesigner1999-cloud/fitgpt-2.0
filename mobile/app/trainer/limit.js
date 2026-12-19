import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Screen, Card, Button, IconButton, Tile, s } from '../../src/ui';
import { C, T } from '../../src/theme';

const OPTIONS = [
  ['per', 'plus', C.accent, 'Pay per extra client', 'A small monthly fee for each client after your first 4'],
  ['pro', 'award', C.carbs, 'Trainer Pro', 'A bigger bundle of client slots for busy trainers'],
  ['gym', 'users', C.info, 'Gym plan', 'Many trainers, one gym dashboard'],
];

export default function ClientLimit() {
  const router = useRouter();
  const [pick, setPick] = useState('per');
  const [asked, setAsked] = useState(false);
  return (
    <Screen>
      <View style={s.row}>
        <IconButton icon="x" onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          <Text style={T.titleL}>Add more clients</Text>
          <Text style={T.caption}>Free plan · 4 of 4 used</Text>
        </View>
      </View>
      <View style={{ alignItems: 'center', gap: 10, paddingVertical: 8 }}>
        <Tile icon="users" size={64} />
        <Text style={[T.titleL, { textAlign: 'center' }]}>Your 4 free client slots are full</Text>
        <Text style={[T.bodyS, { textAlign: 'center' }]}>Pick how you want to add your 5th client. Your first 4 clients always stay free.</Text>
      </View>
      {OPTIONS.map(([v, ic, col, l, d]) => {
        const on = pick === v;
        return (
          <Pressable key={v} onPress={() => setPick(v)}>
            <Card accent={on} style={[s.row, { gap: 12 }, on && { borderColor: 'rgba(255,106,0,0.7)' }]}>
              <Tile icon={ic} color={col} />
              <View style={{ flex: 1 }}><Text style={T.titleS}>{l}</Text><Text style={T.caption}>{d}</Text></View>
              <Feather name={on ? 'check-circle' : 'circle'} size={20} color={on ? C.accent : C.borderStrong} />
            </Card>
          </Pressable>
        );
      })}
      {asked ? (
        <Card style={[s.row, { gap: 10 }]}>
          <Feather name="clock" size={16} color={C.info} />
          <Text style={[T.bodyS, { flex: 1 }]}>Paid client slots open with the official release in April 2027. We'll let you know as soon as they're available.</Text>
        </Card>
      ) : (
        <Button title="Continue" onPress={() => setAsked(true)} />
      )}
      <Text style={[T.caption, { textAlign: 'center' }]}>No payment is taken in this preview.</Text>
    </Screen>
  );
}
