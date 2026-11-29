import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets',
];

const effectiveFirebaseConfig = {
  ...firebaseConfig,
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || firebaseConfig.apiKey,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || firebaseConfig.authDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || firebaseConfig.projectId,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || firebaseConfig.appId,
};

const CUSTOM_GIS_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;

const app = getApps().length ? getApp() : initializeApp(effectiveFirebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
SCOPES.forEach((scope) => provider.addScope(scope));
provider.setCustomParameters({ prompt: 'select_account' });

let isSigningIn = false;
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

function buildFriendlyAuthError(error: unknown): GoogleAuthError {
  const errObj = error as { code?: string; message?: string };
  const code = errObj?.code || 'unknown';
  const rawMessage = errObj?.message || 'ไม่สามารถเชื่อมต่อบัญชี Google ได้';
  const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';
  const projectId = effectiveFirebaseConfig.projectId;

  if (code === 'auth/unauthorized-domain') {
    const firebaseAuthUrl = `https://console.firebase.google.com/project/${projectId}/authentication/settings`;
    return new GoogleAuthError(
      code,
      `โดเมน "${currentHost}" ยังไม่ได้รับอนุญาตใน Firebase Authentication`,
      `<div style="text-align:left;font-size:13px;line-height:1.6;">
        <p style="margin-bottom:8px;">สาเหตุ: โดเมน <strong style="color:#0C7C82;">${currentHost}</strong> ยังไม่ได้เพิ่มในรายชื่อ Authorized domains ของโปรเจกต์ Firebase (<code>${projectId}</code>)</p>
        <p style="font-weight:700;margin-bottom:4px;">วิธีแก้ไขสำหรับ Vercel:</p>
        <ol style="padding-left:18px;margin:0 0 10px 0;">
          <li>เปิด <a href="${firebaseAuthUrl}" target="_blank" rel="noopener noreferrer" style="color:#0C7C82;text-decoration:underline;font-weight:600;">Firebase Authentication Settings</a></li>
          <li>ไปที่หัวข้อ <strong>Authorized domains</strong> แล้วกด <strong>Add domain</strong></li>
          <li>เพิ่มโดเมน <code style="background:#f1f5f9;padding:2px 6px;border-radius:4px;">${currentHost}</code> แล้วบันทึก</li>
        </ol>
        <p style="font-size:12px;color:#64748b;margin:0;">หรือกำหนด Environment Variable ชื่อ <code>VITE_GOOGLE_CLIENT_ID</code> ใน Vercel เพื่อใช้ Google OAuth Client ID ของคุณเอง</p>
      </div>`
    );
  }

  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return new GoogleAuthError(
      code,
      'ยกเลิกการเข้าสู่ระบบก่อนเสร็จสมบูรณ์ กรุณากดปุ่มเชื่อมต่อ Google ใหม่อีกครั้ง'
    );
  }

  if (code === 'auth/popup-blocked') {
    return new GoogleAuthError(
      code,
      'เบราว์เซอร์บล็อกหน้าต่างป๊อปอัป กรุณาอนุญาตป๊อปอัป (Pop-ups) สำหรับเว็บไซต์นี้แล้วลองใหม่'
    );
  }

  if (code === 'auth/network-request-failed') {
    return new GoogleAuthError(
      code,
      'ไม่สามารถเชื่อมต่อเครือข่ายได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่'
    );
  }

  return new GoogleAuthError(code, rawMessage);
}

// --- Optional Google Identity Services (GIS) flow when VITE_GOOGLE_CLIENT_ID is set ---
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
      existing.addEventListener('error', () => reject(new Error('โหลด Google Identity Services ไม่สำเร็จ')));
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

async function signInWithGis(clientId: string): Promise<{ user: User | null; accessToken: string }> {
  await loadGisScript();
  const oauth2 = (window as GisWindow).google?.accounts?.oauth2;
  if (!oauth2) {
    throw new GoogleAuthError('gis/unavailable', 'ไม่สามารถเริ่มต้น Google OAuth Client ได้');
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
        reject(new GoogleAuthError(err.type || 'gis/popup', err.message || 'เปิดหน้าต่าง Google ไม่สำเร็จ'));
      },
    });
    client.requestAccessToken({ prompt: 'select_account' });
  });

  cachedAccessToken = accessToken;
  return { user: auth.currentUser, accessToken };
}

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  // Check if returning from signInWithRedirect fallback
  getRedirectResult(auth)
    .then((result) => {
      if (result) {
        const credential = GoogleAuthProvider.credentialFromResult(result);
        if (credential?.accessToken) {
          cachedAccessToken = credential.accessToken;
          if (onAuthSuccess) onAuthSuccess(result.user, cachedAccessToken);
        }
      }
    })
    .catch((err) => {
      console.error('Redirect auth result error:', err);
    });

  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        if (onAuthFailure) onAuthFailure();
      }
    } else if (!cachedAccessToken) {
      if (onAuthFailure) onAuthFailure();
    }
  });
};

export const googleSignIn = async (): Promise<{ user: User | null; accessToken: string } | null> => {
  try {
    isSigningIn = true;

    if (CUSTOM_GIS_CLIENT_ID) {
      return await signInWithGis(CUSTOM_GIS_CLIENT_ID);
    }

    try {
      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (!credential?.accessToken) {
        throw new GoogleAuthError(
          'auth/no-token',
          'ไม่สามารถรับสิทธิ์เข้าถึง Google Sheets ได้ กรุณาลองใหม่อีกครั้ง'
        );
      }
      cachedAccessToken = credential.accessToken;
      return { user: result.user, accessToken: cachedAccessToken };
    } catch (popupError: unknown) {
      const code = (popupError as { code?: string })?.code;
      if (code === 'auth/popup-blocked') {
        await signInWithRedirect(auth, provider);
        return null;
      }
      throw buildFriendlyAuthError(popupError);
    }
  } catch (error) {
    console.error('Google Sign-In error:', error);
    if (error instanceof GoogleAuthError) throw error;
    throw buildFriendlyAuthError(error);
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = (): string | null => {
  return cachedAccessToken;
};

export const clearAccessToken = () => {
  cachedAccessToken = null;
};

export const googleLogout = async () => {
  await auth.signOut();
  cachedAccessToken = null;
};
