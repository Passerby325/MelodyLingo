import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { StorageAccessFramework } from 'expo-file-system/legacy';
import { Platform } from 'react-native';
import * as Sharing from 'expo-sharing';
import { backupFileName } from '../domain/backup';

export async function exportBackupFile(text: string) {
  if (Platform.OS === 'android') {
    // Use the system folder picker. No general external storage permission is required.
    const initial = StorageAccessFramework.getUriForDirectoryInRoot('Documents');
    const folder = await StorageAccessFramework.requestDirectoryPermissionsAsync(initial);
    if (!folder.granted) return;
    const uri = await StorageAccessFramework.createFileAsync(
      folder.directoryUri,
      backupFileName().replace(/\.json$/, ''),
      'application/json',
    );
    await StorageAccessFramework.writeAsStringAsync(uri, text);
    return '学习备份已保存到所选文件夹';
  }
  if (!(await Sharing.isAvailableAsync())) throw new Error('unavailable');
  const file = new File(Paths.cache, backupFileName());
  file.create({ overwrite: true });
  file.write(text);
  await Sharing.shareAsync(file.uri, {
    dialogTitle: '保存学习备份',
    mimeType: 'application/json',
    UTI: 'public.json',
  });
}

export async function readBackupFile() {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain'],
    multiple: false,
    copyToCacheDirectory: true,
  });
  if (result.canceled) return;
  const file = new File(result.assets[0].uri);
  if (file.size > 12 * 1024 * 1024) throw new Error('size');
  return file.text();
}
