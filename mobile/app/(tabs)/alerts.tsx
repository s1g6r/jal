import { useCallback, useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { alertRepo } from '@/repo';
import { useAppStore } from '@/store';
import type { Alert, RiskLevel } from '@/types';

const RISK_COLORS: Record<RiskLevel, string> = { low: '#2e7d32', medium: '#b26a00', high: '#c62828' };

export default function AlertsScreen() {
  const { t } = useTranslation();
  const refreshCounts = useAppStore((s) => s.refreshCounts);
  const [alerts, setAlerts] = useState<Alert[]>([]);

  const reload = useCallback(() => setAlerts(alertRepo.all()), []);
  useFocusEffect(useCallback(() => { reload(); }, [reload]));

  const ack = (id: string) => {
    alertRepo.acknowledge(id);
    reload();
    refreshCounts();
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
      {alerts.length === 0 && <Text style={styles.empty}>{t('alerts.empty')}</Text>}
      {alerts.map((a) => (
        <View key={a.id} style={[styles.card, { borderLeftColor: RISK_COLORS[a.riskLevel] }]}>
          <View style={styles.head}>
            <Text style={[styles.level, { color: RISK_COLORS[a.riskLevel] }]}>
              {a.riskLevel.toUpperCase()} · {a.district}
            </Text>
            <Text style={styles.date}>{new Date(a.createdAt).toLocaleDateString()}</Text>
          </View>
          <Text style={styles.message}>{a.message}</Text>
          {a.acknowledged ? (
            <Text style={styles.acked}>✓ {t('alerts.acknowledged')}</Text>
          ) : (
            <Pressable style={styles.button} onPress={() => ack(a.id)}>
              <Text style={styles.buttonText}>{t('alerts.acknowledge')}</Text>
            </Pressable>
          )}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f2f5f7' },
  empty: { color: '#888', margin: 16 },
  card: { backgroundColor: '#fff', margin: 10, marginBottom: 0, padding: 14, borderRadius: 8, borderLeftWidth: 5 },
  head: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  level: { fontWeight: '700' },
  date: { color: '#888', fontSize: 12 },
  message: { color: '#333', fontSize: 13, lineHeight: 18 },
  button: { marginTop: 10, backgroundColor: '#0b4f6c', paddingVertical: 8, borderRadius: 6, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: '600' },
  acked: { marginTop: 10, color: '#2e7d32', fontWeight: '600' },
});
