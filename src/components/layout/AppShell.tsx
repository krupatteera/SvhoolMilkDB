import React, { useState } from 'react';
import {
  Menu,
  X,
  LogOut,
  RefreshCw,
  Milk,
  CalendarDays,
  ChevronDown,
} from 'lucide-react';
import { AcademicYear, SystemSettings } from '../../types';

export interface NavItem {
  id: string;
  label: string;
  shortLabel?: string;
  icon: React.ReactNode;
}

interface AppShellProps {
  roleLabel: string;
  userName: string;
  settings: SystemSettings;
  navItems: NavItem[];
  mobileShortcutIds: string[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
  academicYears: AcademicYear[];
  selectedAcademicYearId: string;
  onSelectAcademicYear?: (yearId: string) => void;
  canSwitchAcademicYear?: boolean;
  onRefresh: () => void;
  isRefreshing: boolean;
  onLogout: () => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  roleLabel,
  userName,
  settings,
  navItems,
  mobileShortcutIds,
  activeTab,
  onTabChange,
  academicYears,
  selectedAcademicYearId,
  onSelectAcademicYear,
  canSwitchAcademicYear = false,
  onRefresh,
  isRefreshing,
  onLogout,
  children,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [logoError, setLogoError] = useState(false);

  const activeNav = navItems.find((n) => n.id === activeTab);
  const mobileItems = navItems.filter((n) => mobileShortcutIds.includes(n.id)).slice(0, 5);
  const selectedYear = academicYears.find((y) => y.id === selectedAcademicYearId);

  const handleSelectNav = (id: string) => {
    onTabChange(id);
    setDrawerOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-[#F4F9FA] text-slate-800 print:block print:min-h-0 print:bg-white">
      {/* Mobile Slide-out Backdrop (click empty area to hide) */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-[2px] md:hidden no-print"
          onClick={() => setDrawerOpen(false)}
        />
      )}

      {/* Left Sidebar (Desktop fixed, Mobile slide-out drawer) */}
      <aside
        className={`fixed md:sticky top-0 left-0 z-50 h-screen w-[264px] shrink-0 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 ease-out no-print ${
          drawerOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Brand Section */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#0C7C82]/10 border border-[#35B4B0]/25 flex items-center justify-center shrink-0 overflow-hidden p-1">
              {settings.logoUrl && !logoError ? (
                <img
                  src={settings.logoUrl}
                  alt="โลโก้"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoError(true)}
                  className="w-full h-full object-contain"
                />
              ) : (
                <Milk className="w-5 h-5 text-[#0C7C82]" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 truncate">
                บันทึกการดื่มนม
              </div>
              <div className="text-xs text-slate-500 truncate">
                {settings.schoolName || 'ระบบโรงเรียน'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 md:hidden cursor-pointer"
            aria-label="ปิดเมนู"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* User Info Strip */}
        <div className="px-5 py-3 bg-[#F8FCFC] border-b border-slate-100">
          <div className="text-[11px] font-semibold text-[#0C7C82]">{roleLabel}</div>
          <div className="text-sm font-bold text-slate-800 truncate">{userName}</div>
        </div>

        {/* Navigation Items with smooth hover effect */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const isActive = item.id === activeTab;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 cursor-pointer ${
                  isActive
                    ? 'bg-[#0C7C82] text-white shadow-sm'
                    : 'text-slate-600 hover:bg-[#35B4B0]/12 hover:text-[#0C7C82] hover:translate-x-1'
                }`}
              >
                <span className="shrink-0">{item.icon}</span>
                <span className="truncate whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Sidebar Logout */}
        <div className="p-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-[#D32F2F] hover:bg-[#EF5350]/10 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>ออกจากระบบ</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 print:block">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:text-[#0C7C82] hover:border-[#35B4B0] md:hidden cursor-pointer shrink-0"
              aria-label="เปิดเมนู"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate whitespace-nowrap">
              {activeNav?.label || 'ระบบบันทึกการดื่มนมนักเรียน'}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Academic Year Indicator / Switcher */}
            {academicYears.length > 0 && (
              <div className="hidden sm:flex items-center gap-1.5 text-xs bg-[#F4F9FA] border border-slate-200 rounded-lg px-2.5 py-1.5">
                <CalendarDays className="w-3.5 h-3.5 text-[#0C7C82] shrink-0" />
                <span className="text-slate-500 whitespace-nowrap">ปีการศึกษา</span>
                {canSwitchAcademicYear && onSelectAcademicYear ? (
                  <div className="relative flex items-center">
                    <select
                      value={selectedAcademicYearId}
                      onChange={(e) => onSelectAcademicYear(e.target.value)}
                      className="appearance-none bg-transparent font-bold text-[#0C7C82] pr-4 focus:outline-none cursor-pointer"
                    >
                      {academicYears.map((ay) => (
                        <option key={ay.id} value={ay.id}>
                          {ay.name} {ay.isActive ? '(ปัจจุบัน)' : ''}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-[#0C7C82] pointer-events-none absolute right-0" />
                  </div>
                ) : (
                  <span className="font-bold text-[#0C7C82] whitespace-nowrap">
                    {selectedYear?.name || '-'}
                  </span>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:border-[#35B4B0] text-slate-700 hover:text-[#0C7C82] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
              title="ซิงค์ข้อมูลล่าสุดจาก Google Sheets"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">ซิงค์ข้อมูล</span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 md:pb-8 max-w-[1400px] w-full mx-auto print:p-0 print:m-0 print:max-w-none print:w-full">
          {children}
        </main>

        {/* Required Footer */}
        <footer className="py-4 px-4 pb-24 md:pb-4 text-center text-xs sm:text-sm text-slate-500 border-t border-slate-200/80 bg-white no-print">
          ระบบบันทึกการดื่มนมนักเรียน {settings.schoolName || ''} โดย รองฯภัทรธีระ ประทุมเม
        </footer>
      </div>

      {/* Mobile-Only Floating Rounded iPhone-Dock Shortcut Navigation Bar */}
      <nav
        className="md:hidden fixed bottom-3 left-3 right-3 z-40 no-print"
        aria-label="เมนูลัดมือถือ"
      >
        <div className="mx-auto max-w-md bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-[22px] shadow-[0_8px_28px_rgba(12,124,130,0.16)] px-2 py-1.5 flex items-center justify-around">
          {mobileItems.map((item) => {
            const isActive = item.id === activeTab;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 px-2.5 py-1.5 rounded-2xl min-w-[56px] transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#0C7C82] text-white shadow-sm'
                    : 'text-slate-500 hover:text-[#0C7C82]'
                }`}
              >
                <span className="w-5 h-5 flex items-center justify-center">{item.icon}</span>
                <span className="text-[10px] font-semibold leading-none whitespace-nowrap">
                  {item.shortLabel || item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
