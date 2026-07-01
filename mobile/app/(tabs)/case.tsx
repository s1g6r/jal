import { useState } from 'react';
import { View, Text, TextInput, Switch, Pressable, ScrollView, StyleSheet, Alert as RNAlert } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Chips } from '@components/Chips';
import { Disclaimer } from '@components/Disclaimer';
import { caseRepo } from '@/repo';
import { useAppStore } from '@/store';
import { uuid, nowIso } from '@/util';
import type { Case, CaseSymptoms, PatientAgeBand, PatientSex, SuspectedDisease } from '@/types';

const AGE_BANDS: PatientAgeBand[] = ['under5', '5-17', '18-45', '46-60', 'over60', 'unknown'];
const SEXES: PatientSex[] = ['male', 'female', 'other', 'unknown'];
const DISEASES: SuspectedDisease[] = ['diarrhoea', 'cholera', 'typhoid', 'hepatitisA', 'unknown'];

const EMPTY_SYMPTOMS: CaseSymptoms = {
  diarrhea: false, vomiting: false, fever: false, jaundice: false, dehydrationSigns: false,
};

export default function CaseScreen() {
  const { t } = useTranslation();
  const { reporterId, district: defaultDistrict, refreshCounts } = useAppStore();

  const [ageBand, setAgeBand] = useState<PatientAgeBand>('unknown');
  const [sex, setSex] = useState<PatientSex>('unknown');
  const [village, setVillage] = useState('');
  const [district, setDistrict] = useState(defaultDistrict);
  const [symptoms, setSymptoms] = useState<CaseSymptoms>(EMPTY_SYMPTOMS);
  const [suspected, setSuspected] = useState<SuspectedDisease | undefined>(undefined);

  const toggle = (key: keyof CaseSymptoms) => setSymptoms((s) => ({ ...s, [key]: !s[key] }));

  const save = () => {
    if (!village.trim() || !district.trim()) {
      RNAlert.alert(t('common.required'));
      return;
    }
    const c: Case = {
      id: uuid(),
      patientAgeBand: ageBand,
      sex,
      village: village.trim(),
      district: district.trim(),
      symptoms,
      suspectedDisease: suspected,
      reportedAt: nowIso(),
      reporterId,
      synced: false,
    };
    caseRepo.insert(c);
    refreshCounts();
    // Reset for the next entry.
    setVillage(''); setSymptoms(EMPTY_SYMPTOMS); setSuspected(undefined);
    RNAlert.alert(t('common.saved'));
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
      <Disclaimer />
      <View style={styles.section}>
        <Text style={styles.label}>{t('case.ageBand')}</Text>
        <Chips options={AGE_BANDS.map((v) => ({ value: v, label: v }))} value={ageBand} onChange={setAgeBand} />

        <Text style={styles.label}>{t('case.sex')}</Text>
        <Chips options={SEXES.map((v) => ({ value: v, label: v }))} value={sex} onChange={setSex} />

        <Text style={styles.label}>{t('case.village')} *</Text>
        <TextInput style={styles.input} value={village} onChangeText={setVillage} placeholder="Village" />

        <Text style={styles.label}>{t('case.district')} *</Text>
        <TextInput style={styles.input} value={district} onChangeText={setDistrict} placeholder="District" />

        <Text style={styles.label}>{t('case.symptoms')}</Text>
        {([
          ['diarrhea', t('case.diarrhea')],
          ['vomiting', t('case.vomiting')],
          ['fever', t('case.fever')],
          ['jaundice', t('case.jaundice')],
          ['dehydrationSigns', t('case.dehydration')],
        ] as [keyof CaseSymptoms, string][]).map(([key, lbl]) => (
          <View key={key} style={styles.switchRow}>
            <Text style={styles.switchLabel}>{lbl}</Text>
            <Switch value={!!symptoms[key]} onValueChange={() => toggle(key)} />
          </View>
        ))}

        <Text style={styles.label}>{t('case.suspected')}</Text>
        <Chips options={DISEASES.map((v) => ({ value: v, label: v }))} value={suspected} onChange={setSuspected} />

        <Pressable style={styles.button} onPress={save}>
          <Text style={styles.buttonText}>{t('case.save')}</Text>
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
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
  switchLabel: { fontSize: 14, color: '#333', flex: 1 },
  button: { backgroundColor: '#0b4f6c', padding: 14, borderRadius: 8, alignItems: 'center', marginTop: 20 },
  buttonText: { color: '#fff', fontWeight: '600', fontSize: 15 },
});
