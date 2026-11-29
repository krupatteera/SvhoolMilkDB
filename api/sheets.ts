import crypto from 'crypto';

const DEFAULT_SPREADSHEET_ID = '1GZ-FXepC4BKDHtuQs3zBCfquWgYR4mc39hIQPs3fnFw';
const SHEETS_API = 'https://sheets.googleapis.com/v4/spreadsheets';

interface ReqLike {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface ResLike {
  status: (code: number) => ResLike;
  json: (data: unknown) => void;
  setHeader: (name: string, value: string) => void;
  end: (body?: string) => void;
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

async function getServiceAccountToken(email: string, privateKey: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64UrlEncode(
    JSON.stringify({
      iss: email,
      scope: 'https://www.googleapis.com/auth/spreadsheets',
      aud: 'https://oauth2.googleapis.com/token',
      exp: now + 3600,
      iat: now,
    })
  );

  const unsignedJwt = `${header}.${claim}`;
  const normalizedKey = privateKey.replace(/\\n/g, '\n');
  const sign = crypto.createSign('RSA-SHA256');
  sign.update(unsignedJwt);
  sign.end();
  const signature = base64UrlEncode(sign.sign(normalizedKey));
  const assertion = `${unsignedJwt}.${signature}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });

  if (!tokenRes.ok) {
    const text = await tokenRes.text();
    throw new Error(`Service account token error: ${text}`);
  }

  const tokenJson = (await tokenRes.json()) as { access_token: string };
  return tokenJson.access_token;
}

export default async function handler(req: ReqLike, res: ResLike) {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || '';
  const privateKey = process.env.GOOGLE_PRIVATE_KEY || '';
  const defaultSheetId = process.env.GOOGLE_SPREADSHEET_ID || DEFAULT_SPREADSHEET_ID;

  if (req.method === 'GET' && req.query?.action === 'status') {
    return res.status(200).json({
      configured: Boolean(email && privateKey),
      spreadsheetId: defaultSheetId,
    });
  }

  if (!email || !privateKey) {
    return res.status(501).json({
      error: 'Service account is not configured on the server.',
    });
  }

  try {
    const token = await getServiceAccountToken(email, privateKey);
    const bodyObj = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {}) as {
      action?: string;
      spreadsheetId?: string;
      ranges?: string[];
      sheetName?: string;
      values?: string[][];
      data?: Array<{ range: string; values: string[][] }>;
      requests?: unknown[];
    };

    const spreadsheetId =
      (typeof req.query?.spreadsheetId === 'string' ? req.query.spreadsheetId : '') ||
      bodyObj.spreadsheetId ||
      defaultSheetId;

    if (req.method === 'GET') {
      const action = req.query?.action;
      if (action === 'meta') {
        const r = await fetch(
          `${SHEETS_API}/${spreadsheetId}?fields=spreadsheetId,properties.title,sheets.properties`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        const data = await r.json();
        return res.status(r.status).json(data);
      }

      if (action === 'batchGet') {
        const rawRanges = req.query?.ranges;
        const rangeList = Array.isArray(rawRanges) ? rawRanges : rawRanges ? [rawRanges] : [];
        const qs = rangeList.map((rg) => `ranges=${encodeURIComponent(rg)}`).join('&');
        const r = await fetch(`${SHEETS_API}/${spreadsheetId}/values:batchGet?${qs}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await r.json();
        return res.status(r.status).json(data);
      }
    }

    if (req.method === 'POST') {
      if (bodyObj.action === 'batchUpdateStructure') {
        const r = await fetch(`${SHEETS_API}/${spreadsheetId}:batchUpdate`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ requests: bodyObj.requests || [] }),
        });
        const data = await r.json();
        return res.status(r.status).json(data);
      }

      if (bodyObj.action === 'batchUpdateValues') {
        const r = await fetch(`${SHEETS_API}/${spreadsheetId}/values:batchUpdate`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            valueInputOption: 'RAW',
            data: bodyObj.data || [],
          }),
        });
        const data = await r.json();
        return res.status(r.status).json(data);
      }

      if (bodyObj.action === 'batchClear') {
        const r = await fetch(`${SHEETS_API}/${spreadsheetId}/values:batchClear`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ ranges: bodyObj.ranges || [] }),
        });
        const data = await r.json();
        return res.status(r.status).json(data);
      }

      if (bodyObj.action === 'replaceSheet' && bodyObj.sheetName) {
        await fetch(`${SHEETS_API}/${spreadsheetId}/values/${bodyObj.sheetName}!A:Z:clear`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({}),
        });

        const r = await fetch(
          `${SHEETS_API}/${spreadsheetId}/values/${bodyObj.sheetName}!A1?valueInputOption=RAW`,
          {
            method: 'PUT',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              range: `${bodyObj.sheetName}!A1`,
              values: bodyObj.values || [],
            }),
          }
        );
        const data = await r.json();
        return res.status(r.status).json(data);
      }
    }

    return res.status(400).json({ error: 'Unsupported action' });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Internal server error',
    });
  }
}
