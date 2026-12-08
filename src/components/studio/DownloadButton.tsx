import { useState } from 'react';
import { saveLabFile } from '../../engine/labFile';

export default function DownloadButton({ filename, mimeType, createFile, children }: {
  filename: string;
  mimeType: 'text/html' | 'text/csv';
  createFile: () => Blob;
  children: string;
}) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  return (
    <div className="studio-download">
      <button type="button" className="btn-secondary" disabled={busy} onClick={async () => {
        setBusy(true);
        setStatus('');
        try {
          const saved = await saveLabFile(filename, createFile(), mimeType);
          setStatus(saved ? 'File export complete.' : 'Save canceled.');
        } catch (error) {
          setStatus(error instanceof Error ? error.message : 'The file could not be saved.');
        } finally {
          setBusy(false);
        }
      }}>{busy ? 'Preparing file…' : children}</button>
      <span role="status">{status}</span>
    </div>
  );
}
