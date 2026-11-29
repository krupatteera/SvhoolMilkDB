import React, { useState, useEffect } from 'react';
import {
  Save,
  KeyRound,
  Trash2,
  ExternalLink,
  Image as ImageIcon,
  Database,
  Building2,
  Settings2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { SystemSettings } from '../../types';
import { confirmAction, confirmDelete, showError, showWarning } from '../../utils/swal';
import { AdminPinModal } from './AdminPinModal';
import { DbConnectionMode, extractSpreadsheetId } from '../../services/sheetsDb';

interface SystemSettingsViewProps {
  settings: SystemSettings;
  spreadsheetId: string;
  gasUrl: string;
  connectionMode: DbConnectionMode;
  onUpdateSettings: (newSettings: SystemSettings) => Promise<void>;
  onChangeSpreadsheet: (newId: string) => Promise<void>;
  onOpenConnectModal: () => void;
  onResetAllData: () => Promise<void>;
}

const MODE_LABELS: Record<DbConnectionMode, string> = {
  api: 'เชื่อมต่อตรง (Server API)',
  gas: 'เชื่อมต่อตรง (Google Apps Script)',
  oauth: 'เชื่อมต่อแล้ว (Google OAuth)',
  'public-ro': 'อ่านข้อมูลสาธารณะ (ยังไม่มีสิทธิ์เขียน)',
  disconnected: 'ยังไม่ได้เชื่อมต่อฐานข้อมูล',
};

export const SystemSettingsView: React.FC<SystemSettingsViewProps> = ({
  settings,
  spreadsheetId,
  gasUrl,
  connectionMode,
  onUpdateSettings,
  onChangeSpreadsheet,
  onOpenConnectModal,
  onResetAllData,
}) => {
  const [schoolName, setSchoolName] = useState(settings.schoolName);
  const [affiliation, setAffiliation] = useState(settings.affiliation);
  const [directorName, setDirectorName] = useState(settings.directorName || '');
  const [logoUrl, setLogoUrl] = useState(settings.logoUrl);
  const [previewError, setPreviewError] = useState(false);

  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmNewPin, setConfirmNewPin] = useState('');

  const [sheetInput, setSheetInput] = useState(spreadsheetId);
  const [showPinForReset, setShowPinForReset] = useState(false);

  useEffect(() => {
    setSchoolName(settings.schoolName);
    setAffiliation(settings.affiliation);
    setDirectorName(settings.directorName || '');
    setLogoUrl(settings.logoUrl);
    setPreviewError(false);
  }, [settings]);

  useEffect(() => {
    setSheetInput(spreadsheetId);
  }, [spreadsheetId]);

  const isConnected =
    connectionMode === 'api' || connectionMode === 'gas' || connectionMode === 'oauth';

  const handleSaveSchoolInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await confirmAction(
      'บันทึกการตั้งค่าระบบ?',
      'ระบบจะอัปเดตชื่อโรงเรียน ชื่อสังกัด ชื่อผู้อำนวยการสถานศึกษา และโลโก้ลงในฐานข้อมูล Google Sheets'
    );
    if (!ok) return;

    await onUpdateSettings({
      ...settings,
      schoolName: schoolName.trim(),
      affiliation: affiliation.trim(),
      directorName: directorName.trim(),
      logoUrl: logoUrl.trim(),
    });
  };

  const handleChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (currentPin !== settings.adminPin) {
      await showError('รหัสผ่านเดิมไม่ถูกต้อง', 'กรุณาตรวจสอบรหัส PIN 6 หลักปัจจุบัน');
      return;
    }
    if (!/^\d{6}$/.test(newPin)) {
      await showWarning('รูปแบบรหัสไม่ถูกต้อง', 'รหัส PIN ใหม่ต้องเป็นตัวเลข 6 หลักเท่านั้น');
      return;
    }
    if (newPin !== confirmNewPin) {
      await showWarning('รหัสผ่านไม่ตรงกัน', 'กรุณากรอกยืนยันรหัส PIN ใหม่ให้ตรงกัน');
      return;
    }

    const ok = await confirmAction(
      'เปลี่ยนรหัสผ่านผู้ดูแลระบบ?',
      'คุณต้องการอัปเดตรหัส PIN 6 หลักใหม่ใช่หรือไม่'
    );
    if (!ok) return;

    await onUpdateSettings({
      ...settings,
      adminPin: newPin,
    });
    setCurrentPin('');
    setNewPin('');
    setConfirmNewPin('');
  };

  const handleConnectSheet = async (e: React.FormEvent) => {
    e.preventDefault();
    const extracted = extractSpreadsheetId(sheetInput);
    if (!extracted) {
      await showWarning('กรุณาระบุ Spreadsheet ID หรือ URL');
      return;
    }
    const ok = await confirmAction(
      'เปลี่ยนไฟล์ Google Sheets?',
      `ระบบจะเชื่อมต่อกับไฟล์ ID: ${extracted}`
    );
    if (!ok) return;
    await onChangeSpreadsheet(extracted);
  };

  const handleVerifyResetPin = async (enteredPin: string) => {
    if (enteredPin !== settings.adminPin) {
      return false;
    }
    setShowPinForReset(false);
    const confirmed = await confirmDelete(
      'ยืนยันลบข้อมูลทั้งหมดถาวร?',
      'ข้อมูลปีการศึกษา ชั้นเรียน ห้องเรียน ครู นักเรียน และบันทึกการดื่มนมทั้งหมดใน Google Sheets จะถูกล้างและไม่สามารถกู้คืนได้'
    );
    if (confirmed) {
      await onResetAllData();
    }
    return true;
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Google Sheets Connection Panel (Moved from Login Screen to Admin Settings) */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 bg-[#F8FCFC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Database className="w-5 h-5 text-[#0C7C82]" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                การเชื่อมต่อฐานข้อมูล Google Sheets
              </h2>
              <p className="text-xs text-slate-500">
                ตั้งค่าครั้งเดียวที่ผู้ดูแลระบบ เมื่อบันทึกแล้วเครื่องอื่นจะเชื่อมต่ออัตโนมัติทันที
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isConnected ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#26A69A]/15 text-[#0C7C82] text-xs font-bold">
                <CheckCircle2 className="w-4 h-4" />
                {MODE_LABELS[connectionMode]}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#FFCA28]/20 text-[#9A6B00] text-xs font-bold">
                <AlertCircle className="w-4 h-4" />
                {MODE_LABELS[connectionMode]}
              </span>
            )}
          </div>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-xl bg-[#F8FCFC] border border-slate-200">
            <div className="space-y-1 min-w-0">
              <div className="text-xs font-semibold text-slate-500">
                Google Sheets ID ที่ใช้งานอยู่
              </div>
              <div className="text-sm font-bold text-slate-900 font-mono-num break-all">
                {spreadsheetId}
              </div>
              {gasUrl && (
                <div className="text-xs text-[#0C7C82] truncate">
                  Apps Script: {gasUrl}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {spreadsheetId && (
                <a
                  href={`https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-10 px-3.5 rounded-lg border border-slate-200 bg-white hover:border-[#0C7C82] text-slate-700 text-xs font-semibold flex items-center gap-1.5"
                >
                  <span>เปิดชีต</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              <button
                type="button"
                onClick={onOpenConnectModal}
                className="h-10 px-4 rounded-lg bg-[#0C7C82] hover:bg-[#096469] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Settings2 className="w-4 h-4" />
                <span>{isConnected ? 'ตั้งค่า / เปลี่ยนการเชื่อมต่อ' : 'เชื่อมต่อ Google Sheets'}</span>
              </button>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 leading-relaxed">
            <strong>วิธีทำให้เปิดเครื่องอื่นแล้วไม่ต้องเชื่อมต่อใหม่:</strong>{' '}
            เมื่อบันทึก Web App URL ของ Apps Script แล้ว ระบบจะบันทึกลิงก์ไว้ในแท็บ{' '}
            <code>Settings</code> ของ Google Sheet ให้อัตโนมัติ (แนะนำให้ตั้งแชร์ Google Sheet แบบ{' '}
            <strong>"ทุกคนที่มีลิงก์สามารถดูได้ (Viewer)"</strong> หรือกำหนดตัวแปร{' '}
            <code>VITE_GAS_WEBAPP_URL</code> ใน Vercel) เพื่อให้ครูหรือเครื่องอื่นเชื่อมต่ออัตโนมัติทันทีโดยไม่ต้องตั้งค่าซ้ำ
          </div>

          <form onSubmit={handleConnectSheet} className="flex flex-col sm:flex-row gap-2.5 items-end">
            <div className="flex-1 w-full">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                เปลี่ยน Google Sheets ID หรือ URL
              </label>
              <input
                type="text"
                value={sheetInput}
                onChange={(e) => setSheetInput(e.target.value)}
                placeholder="วาง Spreadsheet ID หรือลิงก์ Google Sheets"
                className="w-full h-10 px-3 border border-slate-200 rounded-lg text-xs font-mono-num focus:outline-none focus:border-[#0C7C82]"
              />
            </div>
            <button
              type="submit"
              className="h-10 px-4 rounded-lg border border-[#0C7C82] text-[#0C7C82] hover:bg-[#0C7C82] hover:text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              สลับใช้ชีตนี้
            </button>
          </form>
        </div>
      </div>

      {/* School Profile Settings */}
      <form
        onSubmit={handleSaveSchoolInfo}
        className="bg-white border border-slate-200 rounded-xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-100 bg-[#F8FCFC] flex items-center gap-2.5">
          <Building2 className="w-5 h-5 text-[#0C7C82]" />
          <div>
            <h2 className="text-base font-bold text-slate-900">ข้อมูลโรงเรียนและการแสดงผล</h2>
            <p className="text-xs text-slate-500">
              ข้อมูลส่วนนี้จะแสดงบนหน้าแรก ส่วนหัวรายงาน PDF และส่วนท้ายของระบบ
            </p>
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-6">
          <div className="md:col-span-8 space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                ชื่อโรงเรียน
              </label>
              <input
                type="text"
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                placeholder="เช่น โรงเรียนอนุบาลอุดรธานี"
                className="w-full h-10 px-3.5 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#0C7C82] focus:ring-2 focus:ring-[#35B4B0]/25"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                ชื่อสังกัด
              </label>
              <input
                type="text"
                value={affiliation}
                onChange={(e) => setAffiliation(e.target.value)}
                placeholder="เช่น สำนักงานเขตพื้นที่การศึกษาประถมศึกษาอุดรธานี เขต 1"
                className="w-full h-10 px-3.5 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#0C7C82] focus:ring-2 focus:ring-[#35B4B0]/25"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                ชื่อผู้อำนวยการสถานศึกษา
              </label>
              <input
                type="text"
                value={directorName}
                onChange={(e) => setDirectorName(e.target.value)}
                placeholder="เช่น นายสมชาย ใจดี (แสดงท้ายรายงาน PDF)"
                className="w-full h-10 px-3.5 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#0C7C82] focus:ring-2 focus:ring-[#35B4B0]/25"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                ลิงก์รูปภาพโลโก้โรงเรียน (URL - ไม่บังคับ)
              </label>
              <input
                type="url"
                value={logoUrl}
                onChange={(e) => {
                  setLogoUrl(e.target.value);
                  setPreviewError(false);
                }}
                placeholder="https://example.com/school-logo.png"
                className="w-full h-10 px-3.5 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#0C7C82] focus:ring-2 focus:ring-[#35B4B0]/25"
              />
            </div>
          </div>

          <div className="md:col-span-4 flex flex-col items-center justify-center bg-[#F8FCFC] border border-slate-200 rounded-xl p-4">
            <span className="text-xs font-semibold text-slate-500 mb-3">ตัวอย่างโลโก้โรงเรียน</span>
            <div className="w-28 h-28 rounded-2xl bg-white border border-slate-200 p-2 flex items-center justify-center overflow-hidden">
              {logoUrl && !previewError ? (
                <img
                  src={logoUrl}
                  alt="ตัวอย่างโลโก้โรงเรียน"
                  referrerPolicy="no-referrer"
                  onError={() => setPreviewError(true)}
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="flex flex-col items-center text-slate-400 text-xs gap-1">
                  <ImageIcon className="w-8 h-8 opacity-60" />
                  <span>{previewError ? 'โหลดรูปไม่สำเร็จ' : 'ไม่มีรูปภาพ'}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end">
          <button
            type="submit"
            className="h-10 px-5 rounded-lg bg-[#0C7C82] hover:bg-[#096469] text-white text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>บันทึกข้อมูลโรงเรียน</span>
          </button>
        </div>
      </form>

      {/* Change Admin PIN & Reset All Data */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <form
          onSubmit={handleChangePin}
          className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between"
        >
          <div>
            <div className="px-6 py-4 border-b border-slate-100 bg-[#F8FCFC] flex items-center gap-2.5">
              <KeyRound className="w-5 h-5 text-[#4A2C6D]" />
              <div>
                <h2 className="text-base font-bold text-slate-900">แก้ไขรหัสผ่านผู้ดูแลระบบ</h2>
                <p className="text-xs text-slate-500">รหัส PIN ตัวเลข 6 หลัก</p>
              </div>
            </div>

            <div className="p-6 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  รหัส PIN เดิม (6 หลัก)
                </label>
                <input
                  type="password"
                  maxLength={6}
                  inputMode="numeric"
                  value={currentPin}
                  onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••••"
                  className="w-full h-10 px-3.5 border border-slate-200 rounded-lg text-sm font-mono-num tracking-widest focus:outline-none focus:border-[#0C7C82]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  รหัส PIN ใหม่ (6 หลัก)
                </label>
                <input
                  type="password"
                  maxLength={6}
                  inputMode="numeric"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="ตัวเลข 6 หลัก"
                  className="w-full h-10 px-3.5 border border-slate-200 rounded-lg text-sm font-mono-num tracking-widest focus:outline-none focus:border-[#0C7C82]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ยืนยันรหัส PIN ใหม่
                </label>
                <input
                  type="password"
                  maxLength={6}
                  inputMode="numeric"
                  value={confirmNewPin}
                  onChange={(e) => setConfirmNewPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="กรอกรหัสใหม่อีกครั้ง"
                  className="w-full h-10 px-3.5 border border-slate-200 rounded-lg text-sm font-mono-num tracking-widest focus:outline-none focus:border-[#0C7C82]"
                  required
                />
              </div>
            </div>
          </div>

          <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end">
            <button
              type="submit"
              className="h-10 px-4 rounded-lg bg-[#4A2C6D] hover:bg-[#3A2057] text-white text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              <span>อัปเดตรหัส PIN</span>
            </button>
          </div>
        </form>

        <div className="bg-white border border-[#EF5350]/40 rounded-xl p-6 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-[#D32F2F]">ลบข้อมูลทั้งหมดในระบบ</h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              ล้างข้อมูลปีการศึกษา ชั้นเรียน ห้องเรียน ครู นักเรียน และประวัติการดื่มนมทั้งหมดใน Google Sheets (ต้องยืนยันรหัส PIN ผู้ดูแลระบบ 6 หลักก่อนลบ)
            </p>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowPinForReset(true)}
              className="h-10 px-4 rounded-lg bg-[#D32F2F] hover:bg-[#B71C1C] text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>ลบข้อมูลทั้งหมด</span>
            </button>
          </div>
        </div>
      </div>

      <AdminPinModal
        open={showPinForReset}
        onClose={() => setShowPinForReset(false)}
        onVerify={handleVerifyResetPin}
        title="ยืนยันรหัสผู้ดูแลระบบ"
        subtitle="กรอก PIN 6 หลักเพื่อยืนยันการลบข้อมูลทั้งหมด"
      />
    </div>
  );
};
