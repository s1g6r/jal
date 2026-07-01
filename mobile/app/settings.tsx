import { useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, StyleSheet, Alert as RNAlert } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Chips } from '@components/Chips';
import { useAppStore } from '@/store';
import { LANGUAGES } from '@/i18n';

export default function SettingsScreen() {
  const { t } = useTranslation();
  const { language, backendUrl, district, reporterId, setLanguage, setBackendUrl, setDistrict } = useAppStore();

  const [urlDraft, setUrlDraft] = useState(backendUrl);
  const [districtDraft, setDistrictDraft] = useState(district);

  const save = async () => {
    await setBackendUrl(urlDraft.trim());
    await setDistrict(districtDraft.trim());
    RNAlert.alert(t('common.saved'));
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
      <View style={styles.section}>
        <Text style={styles.label}>{t('settings.language')}</Text>
        <Chips
          options={LANGUAGES.map((l) => ({ value: l.code, label: l.label }))}
          value={language}
          onChange={(code) => setLanguage(code)}
        />
        <Text style={styles.hint}>* Placeholder translations — to be reviewed by native speakers.</Text>

        <Text style={styles.label}>{t('settings.district')}</Text>
        <TextInput style={styles.input} value={districtDraft} onChangeText={setDistrictDraft} placeholder="e.g. Cachar" />

        <Text style={styles.label}>{t('settings.backendUrl')}</Text>
        <TextInput style={styles.input} value={urlDraft} onChangeText={setUrlDraft} autoCapitalize="none" placeholder="http://10.0.2.2:8080" />
        <Text style={styles.hint}>Android emulator → 10.0.2.2; physical device → your PC's LAN IP.</Text>

        <Text style={styles.label}>{t('settings.reporterId')}</Text>
        <Text style={styles.readonly}>{reporterId}</Text>

        <Pressable style={styles.button} onPress={save}>
          <Text style={styles.buttonText}>{t('settings.save')}</Text>
        </Pressable>
      </View>

      <View style={styles.section}>
        <Text style={styles.smsTitle}>SMS fallback (documented, not built)</Text>
        <Text style={styles.smsBody}>
          Where there is no data connection at all, a report can be sent by SMS to a gateway
          number in the format:{"\n"}
          <Text style={styles.code}>JR|CASE|village|district|ageBand|symptomsCSV</Text>{"\n"}
          <Text style={styles.code}>JR|WATER|village|district|source|turbidity|ecoli</Text>{"\n"}
          A server-side gateway (not included in this demo) would parse these into the same
          Case / WaterReport records as the online sync path.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f2f5f7' },
  section: { backgroundColor: '#fff', margin: 10, padding: 14, borderRadius: 8 },
  label: { fontWeight: '600', color: '#0b4f6c', marginTop: 14, marginBottom: 6 },
  input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 6, padding: 10 },
  hint: { color: '#888', fontSize: 11, marginTop: 4 },
  readonly: { color: '#444', fontFamily: 'monospace' },
  button: { backgroundColor: '#0b4f6c', padding: 14, borderRadius: 8, alignItems: 'center', marginTop: 20 },
  buttonText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  smsTitle: { fontWeight: '700', color: '#0b4f6c', marginBottom: 6 },
  smsBody: { color: '#555', fontSize: 12, lineHeight: 18 },
  code: { fontFamily: 'monospace', color: '#0b4f6c', fontSize: 11 },
});
