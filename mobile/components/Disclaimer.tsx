import { View, Text, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';

/** Persistent advisory banner. Reinforces "decision support, not diagnosis". */
export function Disclaimer() {
  const { t } = useTranslation();
  return (
    <View style={styles.banner}>
      <Text style={styles.text}>⚠ {t('disclaimer')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { backgroundColor: '#fff4e5', borderColor: '#f0b429', borderWidth: 1, padding: 10, borderRadius: 6, margin: 10 },
  text: { color: '#7a4f01', fontSize: 12, lineHeight: 16 },
});
