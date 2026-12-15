import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { dbPromise, initializeDatabase } from './db';

export async function exportBackupPDF() {
  await initializeDatabase();
  const db = await dbPromise;

  const videos = await db.getAllAsync<{
    id: number;
    title: string;
    url: string;
    platform: string | null;
    category: string | null;
    created_at: string;
  }>('SELECT * FROM videos ORDER BY id DESC');

  if (videos.length === 0) {
    throw new Error('No saved links available for backup.');
  }

  const rows = videos.map((video, index) => `
    <tr>
      <td>${index + 1}</td>
      <td>${escapeHtml(video.title)}</td>
      <td>${escapeHtml(video.category || 'Other')}</td>
      <td>${escapeHtml(video.platform || 'Unknown')}</td>
      <td><a href="${escapeHtml(video.url)}">${escapeHtml(video.url)}</a></td>
    </tr>
  `).join('');

  const html = `
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <style>
          body { font-family: Arial; padding: 20px; color: #202640; }
          h1 { color: #6655E8; }
          table { width: 100%; border-collapse: collapse; }
          th, td { border: 1px solid #ddd; padding: 8px; text-align: left; font-size: 10px; }
          th { background: #6655E8; color: white; }
          a { color: #6655E8; word-break: break-all; }
        </style>
      </head>
      <body>
        <h1>EASY LIFE</h1>
        <p>My Saved Video Links Backup</p>
        <p>Total saved links: ${videos.length}</p>
        <table>
          <tr><th>No.</th><th>Title</th><th>Category</th><th>Platform</th><th>Video Link</th></tr>
          ${rows}
        </table>
      </body>
    </html>
  `;

  const result = await Print.printToFileAsync({ html });


  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(result.uri, {
      mimeType: 'application/pdf',
      dialogTitle: 'Share EASY LIFE Backup',
      UTI: 'com.adobe.pdf',
    });
  }

  return result.uri;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[char] || char);
}


