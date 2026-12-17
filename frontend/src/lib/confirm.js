// Cross-platform confirmation dialog (works on both mobile and web).
import { Alert, Platform } from 'react-native';

export function confirmAction({
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  destructive = false,
}) {
  if (Platform.OS === 'web') {
    const promptText = message ? `${title}\n\n${message}` : title;
    return Promise.resolve(window.confirm(promptText));
  }

  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: cancelText, style: 'cancel', onPress: () => resolve(false) },
        {
          text: confirmText,
          style: destructive ? 'destructive' : 'default',
          onPress: () => resolve(true),
        },
      ],
      { cancelable: true, onDismiss: () => resolve(false) }
    );
  });
}
