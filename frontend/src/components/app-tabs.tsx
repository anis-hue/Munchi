// Bottom tab bar on iOS and Android, for every role. The web version is
// app-tabs.web.tsx. The tabs themselves are listed once, in lib/roles.js.
//
// Icons are plain PNG images (assets/images/tabIcons, drawn from the same
// Material Community icons the web tab bar uses). PNGs work everywhere,
// including Expo Go; "template" mode lets the tab bar colour them.
import { NativeTabs } from 'expo-router/native-tabs';

import { ROLE_TABS } from '@/lib/roles';
import { colors } from '@/theme';

export default function AppTabs({ role }: { role: keyof typeof ROLE_TABS }) {
  return (
    <NativeTabs
      backgroundColor={colors.surface}
      indicatorColor={colors.primarySoft}
      iconColor={{ default: colors.textMuted, selected: colors.primary }}
      labelStyle={{ default: { color: colors.textMuted }, selected: { color: colors.primary } }}
      // Android hides unselected labels when there are 4+ tabs; always show them.
      labelVisibilityMode="labeled">
      {ROLE_TABS[role].map((tab) => (
        <NativeTabs.Trigger key={tab.name} name={tab.name}>
          <NativeTabs.Trigger.Label>{('shortLabel' in tab && tab.shortLabel) || tab.label}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon src={tab.image} renderingMode="template" />
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
