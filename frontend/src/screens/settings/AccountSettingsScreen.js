// Account settings & security.
//   Profile      photo (upload/remove), name and phone (Edit profile)
//   Login        email, password, log out of all devices
//   Notifications + privacy switches (saved in user_settings)
//   Danger zone  delete account
import { useCallback, useEffect, useState } from 'react';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as ImagePicker from 'expo-image-picker';
import { ActivityIndicator, Image, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import Screen from '../../components/Screen';
import MessageBanner from '../../components/MessageBanner';
import SectionCard from '../../components/profile/SectionCard';
import MenuRow from '../../components/profile/MenuRow';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import { confirmAction } from '../../lib/confirm';
import { colors, radius, spacing, tints } from '../../theme';

const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

const SWITCHES = {
  notifications: [
    { key: 'notify_new_deals', label: 'New deals nearby', subtitle: 'When shops you like post surplus food' },
    { key: 'notify_order_updates', label: 'Order updates', subtitle: 'Reminders before a claim expires' },
    { key: 'notify_promotions', label: 'News & promotions', subtitle: 'Occasional Munchi news' },
  ],
  privacy: [
    {
      key: 'personalised_recommendations',
      label: 'Personalised recommendations',
      subtitle: 'Use my food preferences to suggest deals',
    },
  ],
};

function SettingSwitch({ item, value, onChange, disabled, last }) {
  return (
    <View style={[styles.switchRow, !last && styles.divider]}>
      <View style={styles.flex}>
        <Text style={styles.switchLabel}>{item.label}</Text>
        <Text style={styles.switchSub}>{item.subtitle}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ true: colors.primary, false: '#D1D5DB' }}
        thumbColor="#FFFFFF"
        accessibilityLabel={item.label}
      />
    </View>
  );
}

export default function AccountSettingsScreen({ navigation }) {
  const { user, profile, uploadAvatar, removeAvatar, signOutEverywhere } = useAuth();
  const [settings, setSettings] = useState(null);
  const [savingKey, setSavingKey] = useState(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [message, setMessage] = useState(null); // { type, text }

  const loadSettings = useCallback(async () => {
    try {
      const data = await apiRequest('/users/me/settings');
      setSettings(data.settings);
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadSettings();
  }, [loadSettings]);

  async function toggle(key, value) {
    const previous = settings;
    setSettings({ ...settings, [key]: value }); // show the change straight away
    setSavingKey(key);
    try {
      const data = await apiRequest('/users/me/settings', { method: 'PUT', body: { [key]: value } });
      setSettings(data.settings);
    } catch (err) {
      setSettings(previous); // undo if saving failed
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSavingKey(null);
    }
  }

  async function choosePhoto() {
    setMessage(null);
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setMessage({ type: 'error', text: 'Please allow access to your photos to choose a profile picture.' });
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.6,
      base64: true,
    });
    if (result.canceled) return;

    const asset = result.assets[0];
    // On the web the photo may arrive as a data: URL instead of base64.
    const base64 = asset.base64 || (asset.uri?.startsWith('data:') ? asset.uri.split(',')[1] : null);
    if (!base64) {
      setMessage({ type: 'error', text: 'This photo could not be read. Please try another one.' });
      return;
    }
    if (base64.length * 0.75 > MAX_PHOTO_BYTES) {
      setMessage({ type: 'error', text: 'This photo is larger than 2 MB. Please choose a smaller one.' });
      return;
    }

    setPhotoBusy(true);
    try {
      await uploadAvatar(base64);
      setMessage({ type: 'success', text: 'Your profile photo has been updated.' });
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setPhotoBusy(false);
    }
  }

  async function deletePhoto() {
    const ok = await confirmAction({ title: 'Remove profile photo?', confirmText: 'Remove', destructive: true });
    if (!ok) return;
    setPhotoBusy(true);
    try {
      await removeAvatar();
      setMessage({ type: 'success', text: 'Your profile photo has been removed.' });
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setPhotoBusy(false);
    }
  }

  async function logOutEverywhere() {
    const ok = await confirmAction({
      title: 'Log out of all devices?',
      message: 'You will be logged out on every phone and browser, including this one.',
      confirmText: 'Log out everywhere',
      destructive: true,
    });
    if (ok) await signOutEverywhere();
  }

  const email = user?.email ?? profile?.email;

  return (
    <Screen>
      {message ? <MessageBanner type={message.type} message={message.text} /> : null}

      <SectionCard title="Profile" icon="account-circle-outline" tint={tints.brand}>
        <View style={styles.photoRow}>
          {profile?.avatar_url ? (
            <Image source={{ uri: profile.avatar_url }} style={styles.photo} accessibilityLabel="Your profile photo" />
          ) : (
            <View style={[styles.photo, styles.photoEmpty]}>
              <MaterialCommunityIcons name="account" size={36} color={tints.brand.fg} />
            </View>
          )}
          <View style={styles.photoButtons}>
            {photoBusy ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <>
                <Pressable onPress={choosePhoto} style={styles.photoButton} accessibilityRole="button">
                  <MaterialCommunityIcons name="image-edit-outline" size={18} color={colors.primary} />
                  <Text style={styles.photoButtonText}>{profile?.avatar_url ? 'Change photo' : 'Add photo'}</Text>
                </Pressable>
                {profile?.avatar_url ? (
                  <Pressable onPress={deletePhoto} style={styles.photoButton} accessibilityRole="button">
                    <MaterialCommunityIcons name="trash-can-outline" size={18} color={colors.error} />
                    <Text style={[styles.photoButtonText, { color: colors.error }]}>Remove</Text>
                  </Pressable>
                ) : null}
              </>
            )}
          </View>
        </View>
        <MenuRow
          icon="account-edit-outline"
          label="Name and phone number"
          subtitle={`${profile?.full_name || 'No name'} · ${profile?.phone || 'No phone'}`}
          onPress={() => navigation.navigate('EditProfile')}
          last
        />
      </SectionCard>

      <SectionCard title="Login & security" icon="shield-lock-outline" tint={tints.sand}>
        <MenuRow icon="email-outline" tint={tints.sand} label="Email address" subtitle={email} onPress={() => navigation.navigate('ChangeEmail')} />
        <MenuRow icon="lock-reset" tint={tints.sand} label="Change password" onPress={() => navigation.navigate('ChangePassword')} />
        <MenuRow icon="cellphone-arrow-down" label="Log out of all devices" subtitle="If you think someone else is using your account" onPress={logOutEverywhere} last />
      </SectionCard>

      <SectionCard title="Notifications" icon="bell-outline" tint={tints.amber}>
        {settings ? (
          SWITCHES.notifications.map((item, i) => (
            <SettingSwitch
              key={item.key}
              item={item}
              value={settings[item.key]}
              onChange={(v) => toggle(item.key, v)}
              disabled={savingKey !== null}
              last={i === SWITCHES.notifications.length - 1}
            />
          ))
        ) : (
          <ActivityIndicator color={colors.primary} />
        )}
        <Text style={styles.note}>Munchi does not send notifications yet. Your choices are saved for when it does.</Text>
      </SectionCard>

      <SectionCard title="Privacy" icon="eye-off-outline" tint={tints.rose}>
        {settings
          ? SWITCHES.privacy.map((item) => (
              <SettingSwitch key={item.key} item={item} value={settings[item.key]} onChange={(v) => toggle(item.key, v)} disabled={savingKey !== null} last />
            ))
          : null}
        <Text style={styles.note}>Only you and Munchi administrators can see your profile details. Vendors only see your claims.</Text>
      </SectionCard>

      <SectionCard title="Danger zone" icon="alert-outline" tint={tints.red}>
        {profile?.role === 'student' ? (
          <MenuRow icon="account-remove-outline" label="Delete my account" onPress={() => navigation.navigate('DeleteAccount')} danger last />
        ) : (
          <Text style={styles.note}>Vendor and administrator accounts can only be closed by a Munchi administrator.</Text>
        )}
      </SectionCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.sm },
  photo: { width: 72, height: 72, borderRadius: 36 },
  photoEmpty: { backgroundColor: tints.brand.bg, alignItems: 'center', justifyContent: 'center' },
  photoButtons: { flex: 1, gap: spacing.sm },
  photoButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    minHeight: 36,
  },
  photoButtonText: { fontSize: 14, fontWeight: '700', color: colors.primary },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm + 4 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  switchLabel: { fontSize: 15, fontWeight: '600', color: colors.text },
  switchSub: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  note: { fontSize: 12, color: colors.textMuted, marginTop: spacing.sm, lineHeight: 18 },
});
