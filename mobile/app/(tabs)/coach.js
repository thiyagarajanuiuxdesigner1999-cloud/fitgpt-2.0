import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { Chip, IconButton, s } from '../../src/ui';
import { C, GRAD, T } from '../../src/theme';
import { api, today } from '../../src/api';

const PROMPTS = [
  'What should I eat before tomorrow\'s workout?',
  'How much protein do I still need today?',
  'My knee hurts on squats. What can I swap?',
  'I want to lose 7 kg in 30 days',
];

export default function Coach() {
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const list = useRef(null);

  const load = useCallback(() => api('/coach/messages').then(setMsgs).catch(() => {}), []);
  useEffect(() => { load(); }, [load]);

  const send = async (t = text) => {
    const body = t.trim();
    if (!body || sending) return;
    setText('');
    setSending(true);
    setMsgs((m) => [...m, { id: 'tmp' + Date.now(), role: 'user', content: body }]);
    try {
      const { message } = await api('/coach/messages', { method: 'POST', body: { text: body, date: today() } });
      setMsgs((m) => [...m, message]);
    } catch (e) {
      setMsgs((m) => [...m, { id: 'err' + Date.now(), role: 'assistant', content: `Sorry, I couldn't reply: ${e.message}` }]);
    } finally { setSending(false); }
  };

  const clear = async () => { await api('/coach/messages', { method: 'DELETE' }).catch(() => {}); setMsgs([]); };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={84}>
        <View style={[s.row, { paddingHorizontal: 20, paddingVertical: 8 }]}>
          <LinearGradient colors={GRAD} style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }}>
            <Feather name="zap" size={22} color={C.onAccent} />
          </LinearGradient>
          <View style={{ flex: 1 }}>
            <Text style={T.titleL}>FitGPT Coach</Text>
            <Text style={T.caption}>Knows your plan, meals and steps</Text>
          </View>
          {msgs.length > 0 && <IconButton icon="trash-2" onPress={clear} />}
        </View>

        <FlatList
          ref={list}
          data={msgs}
          keyExtractor={(m) => String(m.id)}
          contentContainerStyle={{ padding: 20, gap: 12, flexGrow: 1 }}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
          ListEmptyComponent={
            <View style={{ gap: 12 }}>
              <Text style={T.display}>Hi, what can <Text style={{ color: C.accent }}>I help with?</Text></Text>
              {PROMPTS.map((p) => (
                <Pressable key={p} onPress={() => send(p)} style={[s.card, s.row, { padding: 14 }]}>
                  <Feather name="message-circle" size={18} color={C.accent} />
                  <Text style={[T.bodyS, { color: C.text, flex: 1 }]}>{p}</Text>
                </Pressable>
              ))}
            </View>
          }
          renderItem={({ item }) => item.role === 'user' ? (
            <View style={{ alignSelf: 'flex-end', maxWidth: '82%', backgroundColor: C.surface3, padding: 12, borderRadius: 18, borderBottomRightRadius: 4 }}>
              <Text style={[T.body, { color: C.text }]}>{item.content}</Text>
            </View>
          ) : (
            <View style={{ alignSelf: 'flex-start', maxWidth: '90%', backgroundColor: C.surface, borderColor: C.border, borderWidth: 1, padding: 14, borderRadius: 18, borderTopLeftRadius: 4 }}>
              <Text style={[T.body, { color: C.text }]}>{item.content}</Text>
            </View>
          )}
          ListFooterComponent={sending ? <View style={[s.row, { marginTop: 8 }]}><ActivityIndicator color={C.accent} /><Text style={T.caption}>Coach is thinking…</Text></View> : null}
        />

        <Text style={[T.caption, { textAlign: 'center', marginBottom: 6 }]}>General fitness guidance, not medical advice.</Text>
        <View style={[s.row, { margin: 12, marginTop: 0, padding: 6, paddingLeft: 16, borderRadius: 28, backgroundColor: C.surface, borderWidth: 1, borderColor: C.borderStrong }]}>
          <TextInput value={text} onChangeText={setText} placeholder="Ask your coach…" placeholderTextColor={C.text3}
            style={[T.body, { flex: 1, color: C.text, maxHeight: 120 }]} multiline onSubmitEditing={() => send()} />
          <Pressable onPress={() => send()} disabled={!text.trim() || sending}>
            <LinearGradient colors={GRAD} style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', opacity: text.trim() ? 1 : 0.5 }}>
              <Feather name="send" size={18} color={C.onAccent} />
            </LinearGradient>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
