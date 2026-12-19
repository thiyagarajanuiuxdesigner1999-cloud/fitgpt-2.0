import { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Screen, Card, Button, IconButton, Field, ErrorText, s } from '../src/ui';
import { C, T } from '../src/theme';
import { api } from '../src/api';

const LABELS = ['', 'Not good', 'Could be better', 'Okay', 'Good', 'Love it'];

// Testers tell us what's working and what isn't. It goes straight to the Owner dashboard.
export default function Feedback() {
  const router = useRouter();
  const { from } = useLocalSearchParams();
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [sent, setSent] = useState(false);

  const send = async () => {
    setErr(''); setBusy(true);
    try {
      await api('/feedback', { method: 'POST', body: { rating: rating || undefined, message, screen: String(from || ''), platform: Platform.OS } });
      setSent(true);
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <Screen>
      <View style={s.row}>
        <IconButton icon="chevron-left" onPress={() => router.back()} />
        <Text style={[T.titleL, { flex: 1 }]}>Send feedback</Text>
      </View>
      {sent ? (
        <Card style={{ alignItems: 'center', gap: 10, paddingVertical: 28 }}>
          <Feather name="heart" size={32} color={C.accent} />
          <Text style={T.titleM}>Thank you!</Text>
          <Text style={[T.bodyS, { textAlign: 'center' }]}>Your feedback goes straight to the person building FitGPT. It really helps.</Text>
          <Button title="Done" onPress={() => router.back()} />
        </Card>
      ) : (
        <>
          <Text style={T.body}>What's working, what's confusing, what's missing? Every message is read.</Text>
          <Card style={{ alignItems: 'center', gap: 8 }}>
            <Text style={T.label}>How do you like FitGPT so far?</Text>
            <View style={[s.row, { gap: 10 }]}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Pressable key={n} onPress={() => setRating(n)} accessibilityLabel={`${n} star${n > 1 ? 's' : ''}`} hitSlop={6}>
                  <Feather name="star" size={30} color={n <= rating ? C.carbs : C.surface3} />
                </Pressable>
              ))}
            </View>
            <Text style={T.caption}>{LABELS[rating] || 'Tap a star'}</Text>
          </Card>
          <Field label="Your message" value={message} onChangeText={setMessage} multiline numberOfLines={5}
            placeholder="For example: the diet plan should include Kerala food" />
          <ErrorText>{err}</ErrorText>
          <Button title="Send feedback" icon="send" onPress={send} loading={busy} disabled={message.trim().length < 3} />
        </>
      )}
    </Screen>
  );
}
