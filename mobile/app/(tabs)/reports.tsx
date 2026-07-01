import { useCallback, useState } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { caseRepo, waterRepo } from '@/repo';
import type { Case, WaterReport } from '@/types';

export default function ReportsScreen() {
  const { t } = useTranslation();
  const [cases, setCases] = useState<Case[]>([]);
  const [water, setWater] = useState<WaterReport[]>([]);

  useFocusEffect(
    useCallback(() => {
      setCases(caseRepo.all());
      setWater(waterRepo.all());
    }, [])
  );

  const badge = (synced: boolean) => (
    <Text style={[styles.badge, synced ? styles.synced : styles.pending]}>
      {synced ? t('reports.synced') : t('reports.pending')}
    </Text>
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
      <Text style={styles.header}>{t('reports.cases')} ({cases.length})</Text>
      {cases.length === 0 && <Text style={styles.empty}>{t('reports.empty')}</Text>}
      {cases.map((c) => (
        <View key={c.id} style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{c.village}, {c.district}</Text>
            <Text style={styles.sub}>
              {c.patientAgeBand} · {c.suspectedDisease ?? '—'} · {new Date(c.reportedAt).toLocaleDateString()}
            </Text>
          </View>
          {badge(c.synced)}
        </View>
      ))}

      <Text style={styles.header}>{t('reports.water')} ({water.length})</Text>
      {water.length === 0 && <Text style={styles.empty}>{t('reports.empty')}</Text>}
      {water.map((w) => (
        <View key={w.id} style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{w.village}, {w.district}</Text>
            <Text style={styles.sub}>
              {w.sourceType} · turbidity {w.turbidity ?? '—'} · E.coli {w.ecoliPresent === undefined ? '—' : w.ecoliPresent ? 'yes' : 'no'}
            </Text>
          </View>
          {badge(w.synced)}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f2f5f7' },
  header: { fontSize: 16, fontWeight: '700', color: '#0b4f6c', margin: 12, marginBottom: 6 },
  empty: { color: '#888', marginHorizontal: 12 },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', marginHorizontal: 10, marginVertical: 4, padding: 12, borderRadius: 8 },
  title: { fontWeight: '600', color: '#222' },
  sub: { color: '#666', fontSize: 12, marginTop: 2 },
  badge: { fontSize: 11, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, overflow: 'hidden', color: '#fff' },
  synced: { backgroundColor: '#2e7d32' },
  pending: { backgroundColor: '#b26a00' },
});
