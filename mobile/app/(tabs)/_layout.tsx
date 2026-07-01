import { Tabs } from 'expo-router';
import { Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '@/store';

/** Bottom tab navigator. Icons are simple emoji to avoid an icon dependency. */
export default function TabsLayout() {
  const { t } = useTranslation();
  const unread = useAppStore((s) => s.unreadAlerts);

  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: '#0b4f6c' }}>
      <Tabs.Screen
        name="index"
        options={{ title: t('tabs.home'), tabBarIcon: () => <Text>🏠</Text> }}
      />
      <Tabs.Screen
        name="case"
        options={{ title: t('tabs.case'), tabBarIcon: () => <Text>🩺</Text> }}
      />
      <Tabs.Screen
        name="water"
        options={{ title: t('tabs.water'), tabBarIcon: () => <Text>💧</Text> }}
      />
      <Tabs.Screen
        name="reports"
        options={{ title: t('tabs.reports'), tabBarIcon: () => <Text>📋</Text> }}
      />
      <Tabs.Screen
        name="alerts"
        options={{
          title: t('tabs.alerts'),
          tabBarIcon: () => <Text>🔔</Text>,
          tabBarBadge: unread > 0 ? unread : undefined,
        }}
      />
    </Tabs>
  );
}
