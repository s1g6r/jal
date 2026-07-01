import { useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, StyleSheet, Alert as RNAlert } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Chips } from '@components/Chips';
import { Disclaimer } from '@components/Disclaimer';
import { waterRepo } from '@/repo';
import { useAppStore } from '@/store';
import { uuid, nowIso } from '@/util';
import type { WaterReport, WaterSourceType } from '@/types';

const SOURCES: WaterSourceType[] = [
  'well', 'borewell', 'handpump', 'piped', 'spring', 'river', 'pond', 'tank', 'other', 'unknown',
];
type Ecoli = 'unknown' | 'yes' | 'no';

function toNum(s: string): number | undefined {
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : undefined;
}

export default function WaterScreen() {
  const { t } = useTranslation();
  const { reporterId, district: defaultDistrict, refreshCounts } = useAppStore();

  const [village, setVillage] = useState('');
  const [district, setDistrict] = useState(defaultDistrict);
  const [sourceType, setSourceType] = useState<WaterSourceType>('unknown');
  const [turbidity, setTurbidity] = useState('');
  const [ph, setPh] = useState('');
  const [ecoli, setEcoli] = useState<Ecoli>('unknown');
  const [notes, setNotes] = useState('');

  const save = () => {
    if (!village.trim() || !district.trim()) {
      RNAlert.alert(t('common.required'));
      return;
    }
    const w: WaterReport = {
      id: uuid(),
      village: village.trim(),
      district: district.trim(),
      sourceType,
      turbidity: toNum(turbidity),
      ph: toNum(ph),
      ecoliPresent: ecoli === 'unknown' ? undefined : ecoli === 'yes',
      observationNotes: notes.trim() || undefined,
      reportedAt: nowIso(),
      reporterId,
      synced: false,
    };
    waterRepo.insert(w);
    refreshCounts();
    setVillage(''); setTurbidity(''); setPh(''); setEcoli('unknown'); setNotes('');
    RNAlert.alert(t('common.saved'));
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
      <Disclaimer />
      <View style={styles.section}>
        <Text style={styles.label}>{t('water.village')} *</Text>
        <TextInput style={styles.input} value={village} onChangeText={setVillage} placeholder="Village" />

        <Text style={styles.label}>{t('water.district')} *</Text>
        <TextInput style={styles.input} value={district} onChangeText={setDistrict} placeholder="District" />

        <Text style={styles.label}>{t('water.sourceType')}</Text>
        <Chips options={SOURCES.map((v) => ({ value: v, label: v }))} value={sourceType} onChange={setSourceType} />

        <Text style={styles.label}>{t('water.turbidity')}</Text>
        <TextInput style={styles.input} value={turbidity} onChangeText={setTurbidity} keyboardType="numeric" placeholder="e.g. 12" />

        <Text style={styles.label}>{t('water.ph')}</Text>
        <TextInput style={styles.input} value={ph} onChangeText={setPh} keyboardType="numeric" placeholder="e.g. 6.8" />

        <Text style={styles.label}>{t('water.ecoli')}</Text>
        <Chips
          options={[
            { value: 'unknown', label: t('common.unknown') },
            { value: 'yes', label: t('common.yes') },
            { value: 'no', label: t('common.no') },
          ]}
          value={ecoli}
          onChange={setEcoli}
        />

        <Text style={styles.label}>{t('water.notes')}</Text>
        <TextInput
          style={[styles.input, { height: 80 }]}
          value={notes}
          onChangeText={setNotes}
          multiline
          placeholder="e.g. water looks murky after rain"
        />

        <Pressable style={styles.button} onPress={save}>
          <Text style={styles.buttonText}>{t('water.save')}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f2f5f7' },
  section: { backgroundColor: '#fff', margin: 10, padding: 14, borderRadius: 8 },
  label: { fontWeight: '600', color: '#0b4f6c', marginTop: 14, marginBottom: 6 },
  input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 6, padding: 10 },
  button: { backgroundColor: '#0b4f6c', padding: 14, borderRadius: 8, alignItems: 'center', marginTop: 20 },
  buttonText: { color: '#fff', fontWeight: '600', fontSize: 15 },
});
