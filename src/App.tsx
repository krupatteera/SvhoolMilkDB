import React, { Suspense, lazy, useEffect, useState, useCallback, useMemo, useRef } from 'react';
import Swal from 'sweetalert2';
import {
  LayoutDashboard,
  Settings,
  CalendarDays,
  Layers,
  Users,
  UserCheck,
  GraduationCap,
  Printer,
  BookOpenCheck,
  CalendarRange,
} from 'lucide-react';
import {
  AcademicYear,
  AdminTab,
  AppDatabase,
  AuthSession,
  Classroom,
  GradeLevel,
  Holiday,
  HomeroomTeacher,
  MilkRecord,
  Student,
  SystemSettings,
  Teacher,
  TeacherTab,
} from './types';
import {
  googleSignIn,
  getAccessToken,
  clearAccessToken,
  saveCustomGoogleClientId,
  GoogleAuthError,
} from './services/googleAuth';
import {
  AuthExpiredError,
  DEFAULT_GAS_WEBAPP_URL,
  DEFAULT_SPREADSHEET_ID,
  DbConnectionContext,
  DbConnectionMode,
  EMPTY_DATABASE,
  checkServerApiStatus,
  extractSpreadsheetId,
  loadDatabase,
  resetAllDatabase,
  saveAcademicYears,
  saveClassrooms,
  saveGradeLevels,
  saveHolidays,
  saveHomeroomTeachers,
  saveMilkRecords,
  saveSettings,
  saveStudents,
  saveTeachers,
  tryPublicReadSpreadsheet,
} from './services/sheetsDb';
import {
  confirmLogout,
  showError,
  showSuccess,
  showWarning,
} from './utils/swal';
import {
  LoginScreen,
  saveRememberedCredentials,
  clearRememberedCredentials,
} from './components/LoginScreen';
import { AdminPinModal } from './components/admin/AdminPinModal';
import { DirectSheetConnectModal } from './components/ui/DirectSheetConnectModal';
import { AppShell, NavItem } from './components/layout/AppShell';
import {
  DashboardSkeleton,
  LoadingOverlay,
  TableSkeleton,
} from './components/ui/LoadingOverlay';

// Lazy loaded views
const AdminDashboard = lazy(() =>
  import('./components/admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const SystemSettingsView = lazy(() =>
  import('./components/admin/SystemSettingsView').then((m) => ({
    default: m.SystemSettingsView,
  }))
);
const AcademicYearsView = lazy(() =>
  import('./components/admin/AcademicYearsView').then((m) => ({
    default: m.AcademicYearsView,
  }))
);
const CalendarView = lazy(() =>
  import('./components/admin/CalendarView').then((m) => ({
    default: m.CalendarView,
  }))
);
const ClassesView = lazy(() =>
  import('./components/admin/ClassesView').then((m) => ({ default: m.ClassesView }))
);
const TeachersView = lazy(() =>
  import('./components/admin/TeachersView').then((m) => ({ default: m.TeachersView }))
);
const HomeroomTeachersView = lazy(() =>
  import('./components/admin/HomeroomTeachersView').then((m) => ({
    default: m.HomeroomTeachersView,
  }))
);
const StudentsView = lazy(() =>
  import('./components/admin/StudentsView').then((m) => ({ default: m.StudentsView }))
);
const TeacherDashboard = lazy(() =>
  import('./components/teacher/TeacherDashboard').then((m) => ({
    default: m.TeacherDashboard,
  }))
);
const MilkCheckView = lazy(() =>
  import('./components/teacher/MilkCheckView').then((m) => ({ default: m.MilkCheckView }))
);
const PrintReportsView = lazy(() =>
  import('./components/reports/PrintReportsView').then((m) => ({
    default: m.PrintReportsView,
  }))
);

const SPREADSHEET_STORAGE_KEY = 'school_milk_spreadsheet_id';
const GAS_URL_STORAGE_KEY = 'school_milk_gas_webapp_url';

export default function App() {
  const [spreadsheetId, setSpreadsheetId] = useState<string>(
    () => localStorage.getItem(SPREADSHEET_STORAGE_KEY) || DEFAULT_SPREADSHEET_ID
  );
  const [gasUrl, setGasUrl] = useState<string>(
    () =>
      (import.meta.env.VITE_GAS_WEBAPP_URL as string | undefined) ||
      localStorage.getItem(GAS_URL_STORAGE_KEY) ||
      DEFAULT_GAS_WEBAPP_URL
  );
  const [connectionMode, setConnectionMode] = useState<DbConnectionMode>('disconnected');
  const [connectModalOpen, setConnectModalOpen] = useState(false);

  const [db, setDb] = useState<AppDatabase>(EMPTY_DATABASE);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);

  const [session, setSession] = useState<AuthSession>(null);
  const [adminPinModalOpen, setAdminPinModalOpen] = useState(false);

  const [adminTab, setAdminTab] = useState<AdminTab>('dashboard');
  const [teacherTab, setTeacherTab] = useState<TeacherTab>('dashboard');
  const [selectedAdminYearId, setSelectedAdminYearId] = useState<string>('');

  const activeAcademicYear = useMemo(() => {
    return (
      db.academicYears.find((y) => y.id === db.settings.activeAcademicYearId) ||
      db.academicYears.find((y) => y.isActive) ||
      db.academicYears[0]
    );
  }, [db.academicYears, db.settings.activeAcademicYearId]);

  useEffect(() => {
    if (activeAcademicYear && !selectedAdminYearId) {
      setSelectedAdminYearId(activeAcademicYear.id);
    } else if (
      selectedAdminYearId &&
      db.academicYears.length > 0 &&
      !db.academicYears.some((y) => y.id === selectedAdminYearId)
    ) {
      setSelectedAdminYearId(activeAcademicYear?.id || db.academicYears[0].id);
    }
  }, [activeAcademicYear, db.academicYears, selectedAdminYearId]);

  const buildContext = useCallback(
    (override?: Partial<DbConnectionContext>): DbConnectionContext => {
      return {
        mode: override?.mode ?? connectionMode,
        spreadsheetId: override?.spreadsheetId ?? spreadsheetId,
        accessToken: override?.accessToken ?? getAccessToken(),
        gasUrl: override?.gasUrl ?? gasUrl,
      };
    },
    [connectionMode, spreadsheetId, gasUrl]
  );

  const isSyncingRef = useRef(false);

  const loadWithContext = useCallback(
    async (ctx: DbConnectionContext): Promise<AppDatabase | null> => {
      if (isSyncingRef.current) return null;
      isSyncingRef.current = true;
      setIsLoadingData(true);
      setBusyMessage('กำลังโหลดข้อมูลจาก Google Sheets...');
      try {
        const loaded = await loadDatabase(ctx);
        setDb(loaded);
        setConnectionMode(ctx.mode);
        // If sheet Settings contains a saved gasWebAppUrl and we aren't on api/gas yet, sync it locally
        if (loaded.settings.gasWebAppUrl && ctx.mode === 'public-ro') {
          localStorage.setItem(GAS_URL_STORAGE_KEY, loaded.settings.gasWebAppUrl);
          setGasUrl(loaded.settings.gasWebAppUrl);
          setConnectionMode('gas');
        }
        return loaded;
      } catch (err) {
        if (err instanceof AuthExpiredError) {
          clearAccessToken();
          setConnectionMode('disconnected');
          await showWarning('เซสชัน Google หมดอายุ', 'กรุณาเชื่อมต่อ Google Sheets ใหม่อีกครั้ง');
        } else {
          console.error(err);
          await showError(
            'โหลดข้อมูลไม่สำเร็จ',
            err instanceof Error ? err.message : 'ไม่สามารถติดต่อ Google Sheets ได้'
          );
        }
        return null;
      } finally {
        isSyncingRef.current = false;
        setIsLoadingData(false);
        setBusyMessage(null);
      }
    },
    []
  );

  // Auto-connect across any device on startup (NO Firebase):
  // 1) Check Vercel /api/sheets (Service Account)
  // 2) Else check VITE_GAS_WEBAPP_URL or saved localStorage gasUrl
  // 3) Else read Spreadsheet ID 1GZ-FXepC4BKDHtuQs3zBCfquWgYR4mc39hIQPs3fnFw via public GViz;
  //    if Settings.gasWebAppUrl is stored in the sheet, auto-promote this device to full 'gas' mode!
  useEffect(() => {
    let cancelled = false;
    const bootstrap = async () => {
      setIsLoadingData(true);
      try {
        const apiStatus = await checkServerApiStatus();
        if (!cancelled && apiStatus?.configured) {
          const targetId = apiStatus.spreadsheetId || spreadsheetId;
          setSpreadsheetId(targetId);
          await loadWithContext({ mode: 'api', spreadsheetId: targetId });
          return;
        }

        if (!cancelled && gasUrl) {
          await loadWithContext({ mode: 'gas', spreadsheetId, gasUrl });
          return;
        }

        const pubData = await tryPublicReadSpreadsheet(spreadsheetId);
        if (!cancelled && pubData) {
          const syncedGasUrl = pubData.settings.gasWebAppUrl?.trim();
          if (syncedGasUrl) {
            localStorage.setItem(GAS_URL_STORAGE_KEY, syncedGasUrl);
            setGasUrl(syncedGasUrl);
            await loadWithContext({
              mode: 'gas',
              spreadsheetId,
              gasUrl: syncedGasUrl,
            });
          } else {
            setDb(pubData);
            setConnectionMode('public-ro');
          }
        }
      } finally {
        if (!cancelled) setIsLoadingData(false);
      }
    };
    bootstrap();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleConnectGas = async (sheetId: string, newGasUrl: string) => {
    localStorage.setItem(SPREADSHEET_STORAGE_KEY, sheetId);
    localStorage.setItem(GAS_URL_STORAGE_KEY, newGasUrl);
    setSpreadsheetId(sheetId);
    setGasUrl(newGasUrl);
    const ctx: DbConnectionContext = { mode: 'gas', spreadsheetId: sheetId, gasUrl: newGasUrl };
    const loaded = await loadWithContext(ctx);
    // Persist gasWebAppUrl inside the Google Sheet Settings tab so other devices auto-connect
    if (loaded && loaded.settings.gasWebAppUrl !== newGasUrl) {
      const updatedSettings: SystemSettings = {
        ...loaded.settings,
        gasWebAppUrl: newGasUrl,
      };
      try {
        await saveSettings(ctx, updatedSettings);
        setDb((prev) => ({ ...prev, settings: updatedSettings }));
      } catch (err) {
        console.error('Failed to persist gasWebAppUrl to Settings:', err);
      }
    }
    await showSuccess('เชื่อมต่อ Google Sheets สำเร็จ', 'บันทึกการเชื่อมต่อเรียบร้อยแล้ว');
  };

  const handleConnectOAuth = async (sheetId?: string, customClientId?: string) => {
    const targetSheetId = sheetId || spreadsheetId;
    if (customClientId !== undefined) {
      saveCustomGoogleClientId(customClientId);
    }
    setBusyMessage('กำลังเชื่อมต่อ Google Sheets...');
    try {
      const { accessToken } = await googleSignIn(customClientId);
      localStorage.setItem(SPREADSHEET_STORAGE_KEY, targetSheetId);
      setSpreadsheetId(targetSheetId);
      setBusyMessage(null);
      await loadWithContext({
        mode: 'oauth',
        spreadsheetId: targetSheetId,
        accessToken,
      });
      await showSuccess('เชื่อมต่อ Google Sheets สำเร็จ');
    } catch (err) {
      setBusyMessage(null);
      if (err instanceof GoogleAuthError && err.helpHtml) {
        const res = await Swal.fire({
          icon: 'warning',
          title: 'เชื่อมต่อด้วย Google OAuth ไม่สำเร็จ',
          html: err.helpHtml,
          showCancelButton: true,
          confirmButtonText: 'เชื่อมต่อผ่าน Apps Script แทน',
          cancelButtonText: 'ปิด',
          confirmButtonColor: '#0C7C82',
        });
        if (res.isConfirmed) {
          setConnectModalOpen(true);
        }
      } else {
        await showError(
          'เชื่อมต่อ Google ไม่สำเร็จ',
          err instanceof Error ? err.message : 'กรุณาลองใหม่อีกครั้ง'
        );
      }
    }
  };

  const ensureReadable = async (): Promise<boolean> => {
    if (connectionMode !== 'disconnected') return true;
    setBusyMessage('กำลังดึงข้อมูลจากฐานข้อมูล...');
    try {
      const pub = await tryPublicReadSpreadsheet(spreadsheetId);
      if (pub) {
        const syncedGasUrl = pub.settings.gasWebAppUrl?.trim();
        if (syncedGasUrl) {
          localStorage.setItem(GAS_URL_STORAGE_KEY, syncedGasUrl);
          setGasUrl(syncedGasUrl);
          setBusyMessage(null);
          await loadWithContext({ mode: 'gas', spreadsheetId, gasUrl: syncedGasUrl });
          return true;
        }
        setDb(pub);
        setConnectionMode('public-ro');
        return true;
      }
    } finally {
      setBusyMessage(null);
    }
    await showWarning(
      'ยังไม่ได้เชื่อมต่อฐานข้อมูล Google Sheets',
      'กรุณาเข้าสู่ระบบผู้ดูแลระบบ (มุมล่างขวา) เพื่อไปที่เมนูตั้งค่าระบบและเชื่อมต่อ Google Sheets'
    );
    return false;
  };

  const ensureWritable = async (): Promise<DbConnectionContext | null> => {
    if (connectionMode === 'api' || connectionMode === 'gas') {
      return buildContext();
    }
    if (connectionMode === 'oauth' && getAccessToken()) {
      return buildContext();
    }
    await showWarning(
      'ยังไม่ได้เชื่อมต่อสิทธิ์แก้ไข Google Sheets',
      session?.role === 'admin'
        ? 'กรุณากดปุ่ม "เชื่อมต่อ Google Sheets" ในเมนูตั้งค่าระบบก่อนบันทึกข้อมูล'
        : 'กรุณาแจ้งผู้ดูแลระบบตั้งค่าการเชื่อมต่อ Google Sheets ในเมนูตั้งค่าระบบ'
    );
    if (session?.role === 'admin') {
      setAdminTab('settings');
      setConnectModalOpen(true);
    }
    return null;
  };

  const runDbTask = async (
    message: string,
    task: (ctx: DbConnectionContext) => Promise<void>,
    successTitle = 'บันทึกข้อมูลสำเร็จ'
  ) => {
    const ctx = await ensureWritable();
    if (!ctx) return;

    setBusyMessage(message);
    try {
      await task(ctx);
      if (successTitle) {
        await showSuccess(successTitle);
      }
    } catch (err) {
      if (err instanceof AuthExpiredError) {
        clearAccessToken();
        setConnectionMode('disconnected');
        await showWarning('เซสชัน Google หมดอายุ', 'กรุณาเชื่อมต่อ Google Sheets ใหม่อีกครั้งในเมนูตั้งค่าระบบ');
      } else {
        console.error(err);
        await showError(
          'เกิดข้อผิดพลาด',
          err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อมูลลง Google Sheets ได้'
        );
      }
    } finally {
      setBusyMessage(null);
    }
  };

  // --- Auth Handlers ---
  const handleTeacherLogin = async (
    username: string,
    password: string,
    rememberMe: boolean
  ) => {
    const ok = await ensureReadable();
    if (!ok) return;

    const targetYearId = activeAcademicYear?.id || '';
    const candidateTeachers = targetYearId
      ? db.teachers.filter((t) => t.academicYearId === targetYearId)
      : db.teachers;

    const matched = candidateTeachers.find(
      (t) =>
        t.username.trim().toLowerCase() === username.toLowerCase() &&
        t.password === password
    );

    if (!matched) {
      await showError(
        'เข้าสู่ระบบไม่สำเร็จ',
        'ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง (ตรวจสอบปีการศึกษาปัจจุบันกับผู้ดูแลระบบ)'
      );
      return;
    }

    if (rememberMe) {
      saveRememberedCredentials(username, password);
    } else {
      clearRememberedCredentials();
    }

    setTeacherTab('dashboard');
    setSession({ role: 'teacher', teacher: matched });
    await showSuccess(`ยินดีต้อนรับ คุณครู${matched.fullName}`);
  };

  const handleOpenAdminModal = () => {
    // Allow opening Admin PIN directly even before Google Sheets is configured,
    // so Admin can log in and configure Google Sheets inside Settings.
    setAdminPinModalOpen(true);
  };

  const handleVerifyAdminPin = async (enteredPin: string): Promise<boolean> => {
    const currentPin = db.settings.adminPin || '000000';
    if (enteredPin !== currentPin) {
      return false;
    }
    setAdminPinModalOpen(false);
    // If not connected yet, guide Admin directly to System Settings
    const writable =
      connectionMode === 'api' || connectionMode === 'gas' || connectionMode === 'oauth';
    setAdminTab(writable ? 'dashboard' : 'settings');
    setSession({ role: 'admin', name: 'ผู้ดูแลระบบ' });
    await showSuccess('เข้าสู่ระบบผู้ดูแลระบบสำเร็จ');
    return true;
  };

  const handleLogout = async () => {
    const ok = await confirmLogout();
    if (ok) {
      setSession(null);
    }
  };

  // --- Persistence Handlers ---
  const handleUpdateSettings = async (newSettings: SystemSettings) => {
    await runDbTask('กำลังบันทึกการตั้งค่าระบบ...', async (ctx) => {
      const withGas = {
        ...newSettings,
        gasWebAppUrl: newSettings.gasWebAppUrl || gasUrl || ctx.gasUrl || '',
      };
      await saveSettings(ctx, withGas);
      setDb((prev) => ({ ...prev, settings: withGas }));
    });
  };

  const handleChangeSpreadsheet = async (newId: string) => {
    const extracted = extractSpreadsheetId(newId) || DEFAULT_SPREADSHEET_ID;
    localStorage.setItem(SPREADSHEET_STORAGE_KEY, extracted);
    setSpreadsheetId(extracted);
    if (connectionMode === 'api' || connectionMode === 'gas' || connectionMode === 'oauth') {
      await loadWithContext(buildContext({ spreadsheetId: extracted }));
      await showSuccess('เชื่อมต่อไฟล์ Google Sheets สำเร็จ');
    } else {
      setConnectModalOpen(true);
    }
  };

  const handleResetAllData = async () => {
    await runDbTask(
      'กำลังลบข้อมูลทั้งหมดใน Google Sheets...',
      async (ctx) => {
        const pin = db.settings.adminPin || '000000';
        await resetAllDatabase(ctx, pin);
        const preservedGas = gasUrl || db.settings.gasWebAppUrl || '';
        const freshSettings: SystemSettings = {
          ...EMPTY_DATABASE.settings,
          adminPin: pin,
          gasWebAppUrl: preservedGas,
        };
        if (preservedGas) {
          await saveSettings(ctx, freshSettings);
        }
        setDb({
          ...EMPTY_DATABASE,
          settings: freshSettings,
        });
        setSelectedAdminYearId('');
      },
      'ล้างข้อมูลทั้งหมดเรียบร้อยแล้ว'
    );
  };

  const handleSaveAcademicYears = async (years: AcademicYear[], newActiveId: string) => {
    await runDbTask('กำลังบันทึกข้อมูลปีการศึกษา...', async (ctx) => {
      const nextSettings: SystemSettings = {
        ...db.settings,
        activeAcademicYearId: newActiveId,
      };
      await saveAcademicYears(ctx, years);
      await saveSettings(ctx, nextSettings);
      setDb((prev) => ({
        ...prev,
        academicYears: years,
        settings: nextSettings,
      }));
      if (newActiveId) {
        setSelectedAdminYearId(newActiveId);
      }
    });
  };

  const handleSaveGradeLevels = async (items: GradeLevel[]) => {
    await runDbTask('กำลังบันทึกข้อมูลชั้นเรียน...', async (ctx) => {
      await saveGradeLevels(ctx, items);
      setDb((prev) => ({ ...prev, gradeLevels: items }));
    });
  };

  const handleSaveClassrooms = async (items: Classroom[]) => {
    await runDbTask('กำลังบันทึกข้อมูลห้องเรียน...', async (ctx) => {
      await saveClassrooms(ctx, items);
      setDb((prev) => ({ ...prev, classrooms: items }));
    });
  };

  const handleSaveTeachers = async (items: Teacher[]) => {
    await runDbTask('กำลังบันทึกข้อมูลครู...', async (ctx) => {
      await saveTeachers(ctx, items);
      setDb((prev) => ({ ...prev, teachers: items }));
    });
  };

  const handleSaveHomeroomTeachers = async (items: HomeroomTeacher[]) => {
    await runDbTask('กำลังบันทึกข้อมูลครูประจำชั้น...', async (ctx) => {
      await saveHomeroomTeachers(ctx, items);
      setDb((prev) => ({ ...prev, homeroomTeachers: items }));
    });
  };

  const handleSaveStudents = async (items: Student[]) => {
    await runDbTask('กำลังบันทึกข้อมูลนักเรียน...', async (ctx) => {
      await saveStudents(ctx, items);
      setDb((prev) => ({ ...prev, students: items }));
    });
  };

  const handleSaveMilkRecords = async (items: MilkRecord[]) => {
    await runDbTask('กำลังบันทึกการดื่มนมลง Google Sheets...', async (ctx) => {
      await saveMilkRecords(ctx, items);
      setDb((prev) => ({ ...prev, milkRecords: items }));
    });
  };

  const handleSaveHolidays = async (items: Holiday[]) => {
    await runDbTask('กำลังบันทึกข้อมูลปฏิทินวันหยุด...', async (ctx) => {
      await saveHolidays(ctx, items);
      setDb((prev) => ({ ...prev, holidays: items }));
    });
  };

  const adminNavItems: NavItem[] = [
    {
      id: 'dashboard',
      label: 'แดชบอร์ด',
      shortLabel: 'หน้าหลัก',
      icon: <LayoutDashboard className="w-5 h-5" />,
    },
    {
      id: 'settings',
      label: 'ตั้งค่าระบบ',
      shortLabel: 'ตั้งค่า',
      icon: <Settings className="w-5 h-5" />,
    },
    {
      id: 'academic-years',
      label: 'จัดการปีการศึกษา',
      shortLabel: 'ปีการศึกษา',
      icon: <CalendarDays className="w-5 h-5" />,
    },
    {
      id: 'calendar',
      label: 'ปฏิทินวันหยุด',
      shortLabel: 'ปฏิทิน',
      icon: <CalendarRange className="w-5 h-5" />,
    },
    {
      id: 'classes',
      label: 'จัดการชั้นเรียน',
      shortLabel: 'ชั้นเรียน',
      icon: <Layers className="w-5 h-5" />,
    },
    {
      id: 'teachers',
      label: 'จัดการครู',
      shortLabel: 'ครู',
      icon: <Users className="w-5 h-5" />,
    },
    {
      id: 'homeroom',
      label: 'ครูประจำชั้น',
      shortLabel: 'ประจำชั้น',
      icon: <UserCheck className="w-5 h-5" />,
    },
    {
      id: 'students',
      label: 'จัดการนักเรียน',
      shortLabel: 'นักเรียน',
      icon: <GraduationCap className="w-5 h-5" />,
    },
    {
      id: 'reports',
      label: 'พิมพ์รายงานข้อมูล',
      shortLabel: 'รายงาน',
      icon: <Printer className="w-5 h-5" />,
    },
  ];

  const teacherNavItems: NavItem[] = [
    {
      id: 'dashboard',
      label: 'แดชบอร์ด',
      shortLabel: 'หน้าหลัก',
      icon: <LayoutDashboard className="w-5 h-5" />,
    },
    {
      id: 'milk-check',
      label: 'เช็คการดื่มนม',
      shortLabel: 'เช็คดื่มนม',
      icon: <BookOpenCheck className="w-5 h-5" />,
    },
    {
      id: 'reports',
      label: 'พิมพ์รายงานข้อมูล',
      shortLabel: 'รายงาน',
      icon: <Printer className="w-5 h-5" />,
    },
  ];

  const adminSelectedYear =
    db.academicYears.find((y) => y.id === selectedAdminYearId) || activeAcademicYear;

  const handleRefresh = () => {
    if (connectionMode === 'disconnected') {
      ensureReadable();
    } else {
      loadWithContext(buildContext());
    }
  };

  return (
    <>
      <LoadingOverlay visible={Boolean(busyMessage)} message={busyMessage || ''} />

      <DirectSheetConnectModal
        open={connectModalOpen}
        onClose={() => setConnectModalOpen(false)}
        spreadsheetId={spreadsheetId}
        gasUrl={gasUrl}
        onConnectGas={handleConnectGas}
        onConnectOAuth={handleConnectOAuth}
      />

      {!session ? (
        <>
          <LoginScreen
            settings={db.settings}
            isLoadingData={isLoadingData}
            activeYearName={activeAcademicYear?.name}
            onTeacherLogin={handleTeacherLogin}
            onOpenAdminModal={handleOpenAdminModal}
          />
          <AdminPinModal
            open={adminPinModalOpen}
            onClose={() => setAdminPinModalOpen(false)}
            onVerify={handleVerifyAdminPin}
          />
        </>
      ) : session.role === 'admin' ? (
        <AppShell
          roleLabel="ผู้ดูแลระบบ (Admin)"
          userName="ผู้ดูแลระบบ"
          settings={db.settings}
          navItems={adminNavItems}
          mobileShortcutIds={['dashboard', 'classes', 'teachers', 'students', 'reports']}
          activeTab={adminTab}
          onTabChange={(id) => setAdminTab(id as AdminTab)}
          academicYears={db.academicYears}
          selectedAcademicYearId={adminSelectedYear?.id || ''}
          onSelectAcademicYear={setSelectedAdminYearId}
          canSwitchAcademicYear={true}
          onRefresh={handleRefresh}
          isRefreshing={isLoadingData}
          onLogout={handleLogout}
        >
          <Suspense
            fallback={
              adminTab === 'dashboard' ? <DashboardSkeleton /> : <TableSkeleton rows={6} cols={5} />
            }
          >
            {adminTab === 'dashboard' && (
              <AdminDashboard
                db={db}
                academicYearId={adminSelectedYear?.id || ''}
                academicYear={adminSelectedYear}
                isLoading={isLoadingData}
              />
            )}
            {adminTab === 'settings' && (
              <SystemSettingsView
                settings={db.settings}
                spreadsheetId={spreadsheetId}
                gasUrl={gasUrl}
                connectionMode={connectionMode}
                onUpdateSettings={handleUpdateSettings}
                onChangeSpreadsheet={handleChangeSpreadsheet}
                onOpenConnectModal={() => setConnectModalOpen(true)}
                onResetAllData={handleResetAllData}
              />
            )}
            {adminTab === 'academic-years' && (
              <AcademicYearsView
                academicYears={db.academicYears}
                activeAcademicYearId={db.settings.activeAcademicYearId}
                onSaveAcademicYears={handleSaveAcademicYears}
              />
            )}
            {adminTab === 'calendar' && (
              <CalendarView
                academicYear={adminSelectedYear}
                holidays={db.holidays}
                onSaveHolidays={handleSaveHolidays}
              />
            )}
            {adminTab === 'classes' && (
              <ClassesView
                academicYear={adminSelectedYear}
                gradeLevels={db.gradeLevels}
                classrooms={db.classrooms}
                onSaveGradeLevels={handleSaveGradeLevels}
                onSaveClassrooms={handleSaveClassrooms}
              />
            )}
            {adminTab === 'teachers' && (
              <TeachersView
                academicYear={adminSelectedYear}
                teachers={db.teachers}
                onSaveTeachers={handleSaveTeachers}
              />
            )}
            {adminTab === 'homeroom' && (
              <HomeroomTeachersView
                academicYear={adminSelectedYear}
                classrooms={db.classrooms}
                teachers={db.teachers}
                homeroomTeachers={db.homeroomTeachers}
                onSaveHomeroomTeachers={handleSaveHomeroomTeachers}
              />
            )}
            {adminTab === 'students' && (
              <StudentsView
                academicYear={adminSelectedYear}
                classrooms={db.classrooms}
                students={db.students}
                onSaveStudents={handleSaveStudents}
              />
            )}
            {adminTab === 'reports' && (
              <PrintReportsView db={db} academicYear={adminSelectedYear} />
            )}
          </Suspense>
        </AppShell>
      ) : (() => {
        const activeTeacher =
          db.teachers.find((t) => t.id === session.teacher.id) || session.teacher;
        return (
          <AppShell
            roleLabel={activeTeacher.isStaff ? 'เจ้าหน้าที่ (เช็คดื่มนมทุกห้อง)' : 'ครูผู้สอน'}
            userName={activeTeacher.fullName}
            settings={db.settings}
            navItems={teacherNavItems}
            mobileShortcutIds={['dashboard', 'milk-check', 'reports']}
            activeTab={teacherTab}
            onTabChange={(id) => setTeacherTab(id as TeacherTab)}
            academicYears={db.academicYears}
            selectedAcademicYearId={activeAcademicYear?.id || ''}
            canSwitchAcademicYear={false}
            onRefresh={handleRefresh}
            isRefreshing={isLoadingData}
            onLogout={handleLogout}
          >
            <Suspense
              fallback={
                teacherTab === 'dashboard' ? (
                  <DashboardSkeleton />
                ) : (
                  <TableSkeleton rows={8} cols={5} />
                )
              }
            >
              {teacherTab === 'dashboard' && (
                <TeacherDashboard
                  db={db}
                  teacher={activeTeacher}
                  academicYearId={activeAcademicYear?.id || ''}
                  academicYear={activeAcademicYear}
                  isLoading={isLoadingData}
                  onGoToMilkCheck={() => setTeacherTab('milk-check')}
                />
              )}
              {teacherTab === 'milk-check' && (
                <MilkCheckView
                  db={db}
                  teacher={activeTeacher}
                  academicYearId={activeAcademicYear?.id || ''}
                  academicYear={activeAcademicYear}
                  onSaveMilkRecords={handleSaveMilkRecords}
                />
              )}
              {teacherTab === 'reports' && (
                <PrintReportsView
                  db={db}
                  academicYear={activeAcademicYear}
                  restrictToTeacherId={activeTeacher.isStaff ? undefined : activeTeacher.id}
                  prioritizeTeacherId={activeTeacher.isStaff ? activeTeacher.id : undefined}
                />
              )}
            </Suspense>
          </AppShell>
        );
      })()}
    </>
  );
}
