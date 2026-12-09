import { Capacitor, registerPlugin } from '@capacitor/core';

const fileExport = registerPlugin<{
  save(options: { filename: string; csv?: string; content?: string; mimeType?: string }): Promise<{ saved: boolean }>;
}>('CsvExport');

export async function saveLabFile(filename: string, blob: Blob, mimeType: 'text/csv' | 'text/html' | 'application/json'): Promise<boolean> {
  if (Capacitor.getPlatform() === 'android') {
    const content = await blob.text();
    const result = await fileExport.save(mimeType === 'text/csv'
      ? { filename, csv: content }
      : { filename, content, mimeType });
    return result.saved;
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
