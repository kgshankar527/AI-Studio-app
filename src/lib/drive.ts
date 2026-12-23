import type { BackupPayload } from '../types';

export const DRIVE_BACKUP_FILENAME = 'Self Attendance Pro Auto Backup.json';

interface DriveFileMeta {
  id: string;
  name: string;
  modifiedTime?: string;
}

async function driveFetch(
  url: string,
  accessToken: string,
  init: RequestInit = {},
): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: {
      ...(init.headers || {}),
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (res.status === 401) {
    const err = new Error('Google Drive authorization expired. Please sign in with Google again.');
    (err as Error & { status?: number }).status = 401;
    throw err;
  }
  if (res.status === 403) {
    const text = await res.text().catch(() => '');
    let message =
      'Google Drive access denied (403). Add your email under OAuth Consent Screen → Test users or enable Google Drive API.';
    if (text.includes('accessNotConfigured') || text.includes('has not been used in project')) {
      message =
        'Google Drive API is not enabled yet for this Firebase project. Enable it in Google Cloud Console and retry.';
    } else if (
      text.includes('insufficientPermissions') ||
      text.includes('ACCESS_TOKEN_SCOPE_INSUFFICIENT')
    ) {
      message =
        'Google Drive permission checkbox was not granted. Sign in with Google again and allow Drive access.';
    }
    const err = new Error(message);
    (err as Error & { status?: number }).status = 403;
    throw err;
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Google Drive request failed (${res.status}): ${text || res.statusText}`);
  }
  return res;
}

export async function findDriveBackupFile(accessToken: string): Promise<DriveFileMeta | null> {
  const q = encodeURIComponent(
    `name = '${DRIVE_BACKUP_FILENAME}' and trashed = false`,
  );
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime)&pageSize=5`,
    accessToken,
  );
  const data = (await res.json()) as { files?: DriveFileMeta[] };
  return data.files && data.files.length > 0 ? data.files[0] : null;
}

export async function uploadBackupToDrive(
  accessToken: string,
  payload: BackupPayload,
  existingFileId?: string | null,
): Promise<{ fileId: string; modifiedTime: string }> {
  const jsonBody = JSON.stringify(payload, null, 2);

  let targetFileId = existingFileId || null;
  if (!targetFileId) {
    const existing = await findDriveBackupFile(accessToken);
    targetFileId = existing?.id || null;
  }

  if (targetFileId) {
    const res = await driveFetch(
      `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(targetFileId)}?uploadType=media&fields=id,modifiedTime`,
      accessToken,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: jsonBody,
      },
    );
    const updated = (await res.json()) as { id: string; modifiedTime?: string };
    return {
      fileId: updated.id,
      modifiedTime: updated.modifiedTime || new Date().toISOString(),
    };
  }

  const boundary = `sap_boundary_${Date.now()}`;
  const metadata = JSON.stringify({
    name: DRIVE_BACKUP_FILENAME,
    mimeType: 'application/json',
  });
  const multipartBody =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${metadata}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json\r\n\r\n` +
    `${jsonBody}\r\n` +
    `--${boundary}--`;

  const res = await driveFetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,modifiedTime',
    accessToken,
    {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    },
  );
  const created = (await res.json()) as { id: string; modifiedTime?: string };
  return {
    fileId: created.id,
    modifiedTime: created.modifiedTime || new Date().toISOString(),
  };
}

export async function downloadBackupFromDrive(
  accessToken: string,
  fileId?: string | null,
): Promise<{ fileId: string; payload: BackupPayload }> {
  let targetId = fileId || null;
  if (!targetId) {
    const found = await findDriveBackupFile(accessToken);
    if (!found) {
      throw new Error(`No "${DRIVE_BACKUP_FILENAME}" file found in your Google Drive yet.`);
    }
    targetId = found.id;
  }
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(targetId)}?alt=media`,
    accessToken,
  );
  const payload = (await res.json()) as BackupPayload;
  return { fileId: targetId, payload };
}
