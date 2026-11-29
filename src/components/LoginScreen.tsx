import React, { useState } from 'react';
import {
  Milk,
  UserCheck,
  KeyRound,
  ShieldCheck,
  Database,
  LogIn,
  RefreshCw,
  Building2,
  ExternalLink,
  Settings2,
} from 'lucide-react';
import { SystemSettings } from '../types';
import { DbConnectionMode } from '../services/sheetsDb';
import { GoogleSignInButton } from './ui/GoogleSignInButton';

interface LoginScreenProps {
  settings: SystemSettings;
  connectionMode: DbConnectionMode;
  spreadsheetId: string;
  isLoadingData: boolean;
  activeYearName?: string;
  onGoogleSignIn: () => void;
  onOpenConnectModal: () => void;
  onRefreshData: () => void;
  onTeacherLogin: (username: string, password: string) => void;
  onOpenAdminModal: () => void;
}

const MODE_LABELS: Record<DbConnectionMode, string> = {
  api: 'เชื่อมต่อตรง (Server API)',
  gas: 'เชื่อมต่อตรง (Apps Script)',
  oauth: 'เชื่อมต่อแล้ว (Google OAuth)',
  'public-ro': 'อ่านข้อมูลสาธารณะ (รอตั้งค่าสิทธิ์เขียน)',
  disconnected: 'ยังไม่เชื่อมต่อสิทธิ์แก้ไข',
};

export const LoginScreen: React.FC<LoginScreenProps> = ({
  settings,
  connectionMode,
  spreadsheetId,
  isLoadingData,
  activeYearName,
  onGoogleSignIn,
  onOpenConnectModal,
  onRefreshData,
  onTeacherLogin,
  onOpenAdminModal,
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [logoError, setLogoError] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onTeacherLogin(username.trim(), password);
  };

  const displaySchoolName = settings.schoolName || 'โรงเรียน (รอตั้งค่าข้อมูล)';
  const displayAffiliation = settings.affiliation || 'สังกัด (รอตั้งค่าข้อมูล)';
  const isWritableConnected =
    connectionMode === 'api' || connectionMode === 'gas' || connectionMode === 'oauth';

  return (
    <div className="min-h-screen flex flex-col justify-between bg-[#F4F9FA] relative overflow-x-hidden">
      <div className="h-2 w-full bg-gradient-to-r from-[#0C7C82] via-[#35B4B0] to-[#26A69A]" />

      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:px-6 lg:px-8">
        <div className="w-full max-w-4xl">
          {/* Horizontal Login Card */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden grid grid-cols-1 md:grid-cols-12">
            {/* Left Side: School Identity & Google Sheets Direct Link */}
            <div className="md:col-span-6 bg-gradient-to-br from-[#0C7C82] to-[#35B4B0] text-white p-8 sm:p-10 flex flex-col justify-between">
              <div className="space-y-6">
                <div className="flex items-center gap-4">
                  <div className="w-20 h-20 rounded-2xl bg-white/95 p-2 shadow-sm flex items-center justify-center shrink-0 overflow-hidden">
                    {settings.logoUrl && !logoError ? (
                      <img
                        src={settings.logoUrl}
                        alt="โลโก้โรงเรียน"
                        referrerPolicy="no-referrer"
                        onError={() => setLogoError(true)}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <div className="w-full h-full rounded-xl bg-[#35B4B0]/15 flex items-center justify-center text-[#0C7C82]">
                        <Milk className="w-10 h-10" />
                      </div>
                    )}
                  </div>
                  {activeYearName && (
                    <div className="text-xs font-medium text-white/90">
                      ปีการศึกษาปัจจุบัน · <span className="font-bold text-white">{activeYearName}</span>
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  <h1 className="text-3xl sm:text-4xl font-bold tracking-tight leading-snug text-white">
                    ระบบบันทึกการดื่มนมนักเรียน
                  </h1>
                  <div className="pt-2 border-t border-white/20 space-y-1">
                    {isLoadingData ? (
                      <div className="space-y-2 animate-pulse py-1">
                        <div className="h-5 w-48 bg-white/25 rounded" />
                        <div className="h-4 w-36 bg-white/20 rounded" />
                      </div>
                    ) : (
                      <>
                        <p className="text-lg font-semibold text-white flex items-center gap-2">
                          <Building2 className="w-4 h-4 shrink-0 text-white/85" />
                          <span>{displaySchoolName}</span>
                        </p>
                        <p className="text-sm text-white/85 pl-6">{displayAffiliation}</p>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Direct Google Sheets Connection Box (Zero Firebase) */}
              <div className="mt-8 pt-5 border-t border-white/20 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs text-white/95">
                  <span className="flex items-center gap-1.5 font-semibold">
                    <Database className="w-3.5 h-3.5" />
                    Google Sheets ID: <span className="font-mono-num">{spreadsheetId.slice(0, 12)}...</span>
                  </span>
                  <a
                    href={`https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-white/90 hover:text-white underline flex items-center gap-1"
                  >
                    เปิดชีต
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>

                <div className="flex items-center justify-between gap-2 bg-white/15 rounded-xl px-3.5 py-2.5 text-xs">
                  <span className="truncate text-white font-medium">
                    {MODE_LABELS[connectionMode]}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={onRefreshData}
                      className="p-1 rounded hover:bg-white/20 text-white transition-colors cursor-pointer"
                      title="โหลดข้อมูลล่าสุด"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isLoadingData ? 'animate-spin' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={onOpenConnectModal}
                      className="inline-flex items-center gap-1 underline text-white/95 hover:text-white cursor-pointer"
                    >
                      <Settings2 className="w-3.5 h-3.5" />
                      ตั้งค่าเชื่อมต่อ
                    </button>
                  </div>
                </div>

                {!isWritableConnected && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={onOpenConnectModal}
                      className="h-10 px-3 rounded-xl bg-white text-[#0C7C82] hover:bg-slate-50 text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                    >
                      <Database className="w-4 h-4" />
                      <span>เชื่อมต่อตรง (Apps Script)</span>
                    </button>
                    <GoogleSignInButton
                      onClick={onGoogleSignIn}
                      label="Google OAuth"
                      className="w-full !h-10 !text-xs"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Right Side: Teacher Login Form */}
            <div className="md:col-span-6 p-8 sm:p-10 flex flex-col justify-center">
              <div className="mb-6">
                <h2 className="text-xl font-bold text-slate-900">เข้าสู่ระบบสำหรับครู</h2>
                <p className="text-sm text-slate-500 mt-1">
                  กรอกรหัสผู้ใช้งาน (Username) และรหัสผ่านเพื่อบันทึกการดื่มนมนักเรียน
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    รหัสผู้ใช้งาน (Username)
                  </label>
                  <div className="relative">
                    <UserCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="ระบุ Username ของครู"
                      className="w-full h-11 pl-10 pr-4 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-none focus:border-[#0C7C82] focus:ring-2 focus:ring-[#35B4B0]/25 transition-colors"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    รหัสผ่าน (Password)
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="ระบุรหัสผ่าน"
                      className="w-full h-11 pl-10 pr-4 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-none focus:border-[#0C7C82] focus:ring-2 focus:ring-[#35B4B0]/25 transition-colors"
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoadingData}
                  className="w-full h-11 mt-2 bg-[#0C7C82] hover:bg-[#096469] text-white font-semibold rounded-xl shadow-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <LogIn className="w-4 h-4" />
                  <span>เข้าสู่ระบบครู</span>
                </button>
              </form>

              {!isWritableConnected && (
                <div className="mt-5 p-3.5 rounded-xl bg-[#FFCA28]/15 border border-[#FBC02D]/40 text-xs text-slate-700 leading-relaxed">
                  เชื่อมต่อโดยตรงกับ Google Sheets ID{' '}
                  <strong className="font-mono-num">1GZ-FXepC4...</strong> โดยไม่ผ่าน Firebase — กดปุ่ม{' '}
                  <strong>"เชื่อมต่อตรง (Apps Script)"</strong> หรือตั้งค่า Env บน Vercel เพื่อบันทึกข้อมูลได้ทันที
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Floating Bottom-Right Admin Button */}
      <button
        type="button"
        onClick={onOpenAdminModal}
        className="fixed bottom-16 sm:bottom-6 right-5 z-40 group flex items-center gap-2.5 bg-[#4A2C6D] hover:bg-[#3A2057] text-white px-4 py-3 rounded-2xl shadow-lg hover:shadow-xl transition-all cursor-pointer no-print"
        title="เข้าสู่ระบบผู้ดูแลระบบ (PIN 6 หลัก)"
      >
        <ShieldCheck className="w-5 h-5 text-[#AED581]" />
        <span className="text-sm font-semibold whitespace-nowrap">ผู้ดูแลระบบ</span>
      </button>

      {/* Required Footer */}
      <footer className="py-4 px-4 text-center text-xs sm:text-sm text-slate-500 border-t border-slate-200/70 bg-white/80">
        ระบบบันทึกการดื่มนมนักเรียน {settings.schoolName || ''} โดย รองฯภัทรธีระ ประทุมเม
      </footer>
    </div>
  );
};
