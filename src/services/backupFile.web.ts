import { backupFileName } from '../domain/backup';

export async function exportBackupFile(text: string) {
  const href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = href;
  a.download = backupFileName();
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 30000);
  return '已创建学习备份，请查看下载文件';
}

export function readBackupFile() {
  return new Promise<string | undefined>((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.oncancel = () => resolve(undefined);
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return resolve(undefined);
      if (file.size > 12 * 1024 * 1024) return reject(new Error('size'));
      file.text().then(resolve, reject);
    };
    input.click();
  });
}
