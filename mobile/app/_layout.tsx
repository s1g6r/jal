import { useEffect } from 'react';
import { View, Text, Pressable } from 'react-native';
import { Stack, router } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useAppStore } from '@/store';
import '@/i18n';

export default function RootLayout() {
  const ready = useAppStore((s) => s.ready);
  const init = useAppStore((s) => s.init);

  useEffect(() => {
    void init();
  }, [init]);

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0b4f6c' }}>
        <Text style={{ color: '#fff', fontSize: 18 }}>JalRakshak…</Text>
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: '#0b4f6c' },
          headerTintColor: '#fff',
        }}
      >
        <Stack.Screen
          name="(tabs)"
          options={{
            title: 'JalRakshak',
            headerRight: () => (
              <Pressable onPress={() => router.push('/settings')} hitSlop={12}>
                <Text style={{ color: '#fff', fontSize: 20 }}>⚙</Text>
              </Pressable>
            ),
          }}
        />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
      </Stack>
    </SafeAreaProvider>
  );
}
