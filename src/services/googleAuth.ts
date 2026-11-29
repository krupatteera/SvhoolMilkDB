import appletConfig from '../../firebase-applet-config.json';

export const SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets',
];

const CUSTOM_CLIENT_ID_KEY = 'school_milk_google_client_id';

let cachedAccessToken: string | null = null;

export class GoogleAuthError extends Error {
  code: string;
  helpHtml?: string;

  constructor(code: string, message: string, helpHtml?: string) {
    super(message);
    this.name = 'GoogleAuthError';
    this.code = code;
    this.helpHtml = helpHtml;
  }
}

export function getSavedGoogleClientId(): string {
  return (
    (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) ||
    localStorage.getItem(CUSTOM_CLIENT_ID_KEY) ||
    appletConfig.oAuthClientId ||
    ''
  );
}

export function saveCustomGoogleClientId(clientId: string) {
  const trimmed = clientId.trim();
  if (trimmed) {
    localStorage.setItem(CUSTOM_CLIENT_ID_KEY, trimmed);
  } else {
    localStorage.removeItem(CUSTOM_CLIENT_ID_KEY);
  }
}

interface GisTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface GisWindow extends Window {
  google?: {
    accounts?: {
      oauth2?: {
        initTokenClient: (config: {
          client_id: string;
          scope: string;
          callback: (resp: GisTokenResponse) => void;
          error_callback?: (err: { type?: string; message?: string }) => void;
        }) => { requestAccessToken: (opts?: { prompt?: string }) => void };
      };
    };
  };
}

function loadGisScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if ((window as GisWindow).google?.accounts?.oauth2) {
      resolve();
      return;
    }
    const existing = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () =>
        reject(new Error('โหลด Google Identity Services ไม่สำเร็จ'))
      );
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('โหลด Google Identity Services ไม่สำเร็จ'));
    document.head.appendChild(script);
  });
}

export const googleSignIn = async (
  overrideClientId?: string
): Promise<{ accessToken: string }> => {
  const clientId = overrideClientId?.trim() || getSavedGoogleClientId();
  if (!clientId) {
    throw new GoogleAuthError(
      'gis/no-client-id',
      'ไม่พบ Google OAuth Client ID กรุณาเชื่อมต่อผ่าน Google Apps Script หรือระบุ Client ID'
    );
  }

  await loadGisScript();
  const oauth2 = (window as GisWindow).google?.accounts?.oauth2;
  if (!oauth2) {
    throw new GoogleAuthError(
      'gis/unavailable',
      'ไม่สามารถเริ่มต้นบริการเชื่อมต่อ Google ได้ กรุณาลองใหม่อีกครั้ง'
    );
  }

  const accessToken = await new Promise<string>((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPES.join(' '),
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(
            new GoogleAuthError(
              resp.error || 'gis/error',
              resp.error_description || 'ไม่ได้รับสิทธิ์เข้าถึง Google Sheets'
            )
          );
          return;
        }
        resolve(resp.access_token);
      },
      error_callback: (err) => {
        const origin = typeof window !== 'undefined' ? window.location.origin : '';
        reject(
          new GoogleAuthError(
            err.type || 'gis/popup',
            err.message || 'ไม่สามารถเปิดหน้าต่างเชื่อมต่อบัญชี Google ได้',
            `<div style="text-align:left;font-size:13px;line-height:1.6;">
              <p style="margin-bottom:8px;">หากพบปัญหา <strong>origin_mismatch</strong> บนโดเมน <code>${origin}</code></p>
              <p style="margin-bottom:6px;">คุณสามารถเชื่อมต่อกับ Google Sheets ID: <code>1GZ-FXepC4BKDHtuQs3zBCfquWgYR4mc39hIQPs3fnFw</code> ได้ทันทีโดยไม่ต้องตั้งค่า OAuth ด้วยวิธี <strong>Google Apps Script (Web App)</strong></p>
            </div>`
          )
        );
      },
    });
    client.requestAccessToken({ prompt: 'select_account' });
  });

  cachedAccessToken = accessToken;
  return { accessToken };
};

export const getAccessToken = (): string | null => {
  return cachedAccessToken;
};

export const clearAccessToken = () => {
  cachedAccessToken = null;
};

export const googleLogout = async () => {
  cachedAccessToken = null;
};
