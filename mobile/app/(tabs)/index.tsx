import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Disclaimer } from '@components/Disclaimer';
import { useAppStore } from '@/store';

export default function HomeScreen() {
  const { t } = useTranslation();
  const { pending, syncing, lastSyncAt, lastMessage, sync, refreshCounts } = useAppStore();

  // Refresh counts whenever the tab regains focus (after saving a report).
  useFocusEffect(useCallback(() => { refreshCounts(); }, [refreshCounts]));

  return (
    <ScrollView style={styles.container}>
      <Disclaimer />
      <View style={styles.card}>
        <Text style={styles.welcome}>{t('home.welcome')}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.pending}>
          {pending > 0 ? t('home.pending', { count: pending }) : t('home.allSynced')}
        </Text>
        <Pressable
          style={[styles.button, syncing && styles.buttonDisabled]}
          disabled={syncing}
          onPress={() => sync()}
        >
          <Text style={styles.buttonText}>{syncing ? t('home.syncing') : t('home.syncNow')}</Text>
        </Pressable>
        <Text style={styles.meta}>
          {t('home.lastSync', { when: lastSyncAt ? new Date(lastSyncAt).toLocaleString() : t('home.never') })}
        </Text>
        {lastMessage ? <Text style={styles.message}>{lastMessage}</Text> : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.offline}>ℹ {t('home.offlineNote')}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f2f5f7' },
  card: { backgroundColor: '#fff', margin: 10, marginBottom: 0, padding: 14, borderRadius: 8 },
  welcome: { fontSize: 15, color: '#333' },
  pending: { fontSize: 16, fontWeight: '600', color: '#0b4f6c', marginBottom: 10 },
  button: { backgroundColor: '#0b4f6c', padding: 12, borderRadius: 8, alignItems: 'center' },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: '#fff', fontWeight: '600' },
  meta: { marginTop: 8, color: '#666', fontSize: 12 },
  message: { marginTop: 6, color: '#0a7', fontSize: 13 },
  offline: { color: '#555', fontSize: 13, lineHeight: 18 },
});
