import { Alert, Platform, ToastAndroid } from 'react-native';

type ConfirmOptions = {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
};

export function showActionToast(message: string) {
  if (Platform.OS === 'android') {
    ToastAndroid.show(message, ToastAndroid.SHORT);
    return;
  }

  Alert.alert('Information', message);
}

export function confirmAction({
  title,
  message,
  confirmLabel = 'Confirmer',
  cancelLabel = 'Annuler',
}: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      {
        text: cancelLabel,
        style: 'cancel',
        onPress: () => resolve(false),
      },
      {
        text: confirmLabel,
        style: 'default',
        onPress: () => resolve(true),
      },
    ]);
  });
}
