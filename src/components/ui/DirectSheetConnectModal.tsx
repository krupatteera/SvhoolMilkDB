import React, { useState } from 'react';
import { Copy, Check, ExternalLink, Link2, Code2, Shield } from 'lucide-react';
import { Modal } from './Modal';
import { GoogleSignInButton } from './GoogleSignInButton';
import { buildAppsScriptCode, DEFAULT_GAS_WEBAPP_URL } from '../../utils/gasTemplate';
import { DEFAULT_SPREADSHEET_ID, extractSpreadsheetId } from '../../services/sheetsDb';
import { getSavedGoogleClientId } from '../../services/googleAuth';
import { showSuccess, showWarning } from '../../utils/swal';

interface DirectSheetConnectModalProps {
  open: boolean;
  onClose: () => void;
  spreadsheetId: string;
  gasUrl: string;
  onConnectGas: (sheetId: string, gasUrl: string) => Promise<void>;
  onConnectOAuth: (sheetId: string, customClientId?: string) => Promise<void>;
}

export const DirectSheetConnectModal: React.FC<DirectSheetConnectModalProps> = ({
  open,
  onClose,
  spreadsheetId,
  gasUrl,
  onConnectGas,
  onConnectOAuth,
}) => {
  const [tab, setTab] = useState<'gas' | 'oauth'>('gas');
  const [sheetInput, setSheetInput] = useState(spreadsheetId || DEFAULT_SPREADSHEET_ID);
  const [gasInput, setGasInput] = useState(gasUrl || DEFAULT_GAS_WEBAPP_URL);
  const [clientIdInput, setClientIdInput] = useState(getSavedGoogleClientId());
  const [copied, setCopied] = useState(false);

  const effectiveSheetId = extractSpreadsheetId(sheetInput) || DEFAULT_SPREADSHEET_ID;
  const gasCode = buildAppsScriptCode(effectiveSheetId, gasInput.trim() || DEFAULT_GAS_WEBAPP_URL);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(gasCode);
      setCopied(true);
      await showSuccess('คัดลอกโค้ด Apps Script แล้ว');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      await showWarning('ไม่สามารถคัดลอกอัตโนมัติได้ กรุณาคัดลอกจากกล่องข้อความ');
    }
  };

  const handleSubmitGas = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedGas = gasInput.trim();
    if (!cleanedGas.startsWith('https://script.google.com/')) {
      await showWarning(
        'ลิงก์ Apps Script ไม่ถูกต้อง',
        'URL ต้องขึ้นต้นด้วย https://script.google.com/macros/s/...'
      );
      return;
    }
    onClose();
    await onConnectGas(effectiveSheetId, cleanedGas);
  };

  const handleTriggerOAuth = async () => {
    onClose();
    await onConnectOAuth(effectiveSheetId, clientIdInput.trim());
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="เชื่อมต่อ Google Sheets โดยตรง"
      subtitle="ไม่ใช้ Firebase · เชื่อมต่อโดยตรงกับสเปรดชีตของโรงเรียน"
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4">
        {/* Target Spreadsheet ID */}
        <div className="p-3.5 bg-[#F8FCFC] border border-slate-200 rounded-xl space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-bold text-[#0C7C82]">
              Google Sheets ID / URL เป้าหมาย
            </label>
            <a
              href={`https://docs.google.com/spreadsheets/d/${effectiveSheetId}/edit`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-semibold text-[#0C7C82] hover:underline flex items-center gap-1"
            >
              เปิด Google Sheet
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
          <input
            type="text"
            value={sheetInput}
            onChange={(e) => setSheetInput(e.target.value)}
            className="w-full h-9 px-3 bg-white border border-slate-200 rounded-lg text-xs font-mono-num focus:outline-none focus:border-[#0C7C82]"
          />
        </div>

        {/* Mode Switch Tabs */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => setTab('gas')}
            className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              tab === 'gas' ? 'bg-white text-[#0C7C82] shadow-sm' : 'text-slate-600'
            }`}
          >
            <Code2 className="w-4 h-4" />
            <span>Apps Script Web App (แนะนำสำหรับ Vercel)</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('oauth')}
            className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              tab === 'oauth' ? 'bg-white text-[#0C7C82] shadow-sm' : 'text-slate-600'
            }`}
          >
            <Shield className="w-4 h-4" />
            <span>Google OAuth โดยตรง (ไม่ผ่าน Firebase)</span>
          </button>
        </div>

        {tab === 'gas' ? (
          <form onSubmit={handleSubmitGas} className="space-y-4">
            <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1.5 leading-relaxed">
              <p className="font-bold text-slate-800">
                วิธีเชื่อมต่อตรงแบบไม่ต้องใช้ Firebase และไม่ต้องตั้งค่า OAuth:
              </p>
              <ol className="list-decimal pl-4 space-y-1">
                <li>
                  เปิดไฟล์ Google Sheet ด้านบน แล้วไปที่เมนู{' '}
                  <strong>ส่วนขยาย (Extensions) → Apps Script</strong>
                </li>
                <li>
                  ลบโค้ดเดิมออก แล้ววางโค้ดด้านล่าง (กำหนด Sheet ID{' '}
                  <code className="bg-white px-1 rounded border">{effectiveSheetId}</code> ไว้ให้แล้ว)
                </li>
                <li>
                  กด <strong>Deploy → New deployment → Web app</strong> เลือก Execute as{' '}
                  <strong>Me</strong> และ Who has access เป็น <strong>Anyone</strong> แล้วนำ Web app
                  URL มาวางด้านล่าง
                </li>
              </ol>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold text-slate-700">โค้ด Apps Script (Code.gs)</span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="h-7 px-2.5 rounded-md bg-[#0C7C82]/10 hover:bg-[#0C7C82]/20 text-[#0C7C82] text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'คัดลอกแล้ว' : 'คัดลอกโค้ด'}</span>
                </button>
              </div>
              <textarea
                readOnly
                rows={5}
                value={gasCode}
                className="w-full p-2.5 bg-slate-900 text-slate-100 rounded-lg text-[11px] font-mono-num focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                วาง Web App URL ที่ได้จาก Apps Script
              </label>
              <div className="relative">
                <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="url"
                  value={gasInput}
                  onChange={(e) => setGasInput(e.target.value)}
                  placeholder="https://script.google.com/macros/s/.../exec"
                  className="w-full h-10 pl-9 pr-3 border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-[#0C7C82]"
                  required
                />
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                เคล็ดลับ: สามารถตั้งค่า <code>VITE_GAS_WEBAPP_URL</code> ใน Vercel Environment Variables
                เพื่อให้ทุกเครื่องเชื่อมต่ออัตโนมัติทันที
              </p>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-10 px-4 rounded-lg border border-slate-200 text-slate-600 text-xs font-semibold cursor-pointer"
              >
                ปิด
              </button>
              <button
                type="submit"
                className="h-10 px-5 rounded-lg bg-[#0C7C82] hover:bg-[#096469] text-white text-xs font-semibold cursor-pointer"
              >
                บันทึกและเชื่อมต่อทันที
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <p className="text-xs text-slate-600 leading-relaxed">
              เชื่อมต่อด้วย Google Identity Services โดยตรง (ไม่ผ่าน Firebase) โดยต้องนำโดเมน{' '}
              <code className="bg-slate-100 px-1.5 py-0.5 rounded font-semibold">
                {typeof window !== 'undefined' ? window.location.origin : ''}
              </code>{' '}
              ไปเพิ่มใน Authorized JavaScript origins ของ OAuth Client ID ใน Google Cloud Console
            </p>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Google OAuth Client ID
              </label>
              <input
                type="text"
                value={clientIdInput}
                onChange={(e) => setClientIdInput(e.target.value)}
                placeholder="xxxxxx.apps.googleusercontent.com"
                className="w-full h-10 px-3 border border-slate-200 rounded-lg text-xs font-mono-num focus:outline-none focus:border-[#0C7C82]"
              />
            </div>
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={onClose}
                className="h-10 px-4 rounded-lg border border-slate-200 text-slate-600 text-xs font-semibold cursor-pointer"
              >
                ยกเลิก
              </button>
              <GoogleSignInButton
                onClick={handleTriggerOAuth}
                label="Sign in with Google (OAuth)"
              />
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
