import React, { useState } from 'react';
import { View } from 'react-native';
import { parseBackup, serializeBackup } from '../domain/backup';
import { exportBackupFile, readBackupFile } from '../services/backupFile';
import { useAppStore } from '../store';
import { useNav } from '../navigation/types';
import { Btn, Notice, s, T, useFeedback } from './kit';

export function Backup() {
  const data = useAppStore();
  const nav = useNav();
  const { toast, confirm } = useFeedback();
  const [pending, setPending] = useState('');
  const [error, fail] = useState('');
  const available = data.songs.length || data.words.length || data.wrongAnswers.length;
  const save = async () => {
    if (pending) return;
    setPending('save');
    fail('');
    try {
      const confirmation = await exportBackupFile(serializeBackup(data));
      if (confirmation) toast(confirmation);
    } catch {
      fail('导出失败，请检查可用空间和所选位置的写入权限。');
    } finally {
      setPending('');
    }
  };
  const restore = async () => {
    if (pending) return;
    setPending('read');
    fail('');
    try {
      const raw = await readBackupFile();
      if (raw === undefined) return;
      const backup = parseBackup(raw);
      if (!backup)
        return fail('这份备份无效或为空，当前数据未更改。请选择 MelodyLingo 导出的 JSON 文件。');
      confirm({
        title: '恢复这份备份？',
        message:
          '备份包含 ' +
          backup.songs.length +
          ' 首歌、' +
          backup.words.length +
          ' 个单词和 ' +
          backup.wrongAnswers.length +
          ' 道错题。恢复会替换本机曲库、进度和错题，设置与排除词保留。',
        label: '确认恢复',
        action: async () => {
          await data.restoreLearningData(backup);
          nav.reset({ index: 0, routes: [{ name: 'Home' }] });
          toast('已恢复学习数据');
        },
      });
    } catch {
      fail('读取失败，请选择小于 12 MB 的备份文件。');
    } finally {
      setPending('');
    }
  };
  return (
    <View style={s.group}>
      <T style={s.muted}>
        备份包含歌词、单词、错题和学习进度。密钥、设置和排除词保留在本机。请妥善保管备份文件。
      </T>
      <View style={s.wrap}>
        <Btn
          label="导出备份"
          small
          kind="paper"
          disabled={!available || !!pending}
          busy={pending === 'save'}
          onPress={save}
        />
        <Btn
          label="恢复备份"
          small
          kind="paper"
          disabled={!!pending}
          busy={pending === 'read'}
          onPress={restore}
        />
      </View>
      <Notice bad text={error} />
    </View>
  );
}
