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
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  AcademicYear,
  AdminTab,
  AppDatabase,
  AuthSession,
  Classroom,
  GradeLevel,
  HomeroomTeacher,
  MilkRecord,
  Student,
  SystemSettings,
  Teacher,
  TeacherTab,
} from './types';
import {
  googleSignIn,
  initAuth,
  getAccessToken,
  clearAccessToken,
  GoogleAuthError,
} from './services/googleAuth';
import {
  AuthExpiredError,
  EMPTY_DATABASE,
  extractSpreadsheetId,
  findOrCreateSpreadsheet,
  loadAllData,
  resetAllDatabase,
  saveAcademicYears,
  saveClassrooms,
  saveGradeLevels,
  saveHomeroomTeachers,
  saveMilkRecords,
  saveSettings,
  saveStudents,
  saveTeachers,
} from './services/sheetsDb';
import {
  confirmAction,
  confirmLogout,
  showError,
  showSuccess,
  showWarning,
} from './utils/swal';
import { LoginScreen } from './components/LoginScreen';
import { AdminPinModal } from './components/admin/AdminPinModal';
import { AppShell, NavItem } from './components/layout/AppShell';
import {
  DashboardSkeleton,
  LoadingOverlay,
  TableSkeleton,
} from './components/ui/LoadingOverlay';

// Lazy loaded views for code-splitting & lazy loading requirement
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

export default function App() {
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [isGoogleConnected, setIsGoogleConnected] = useState(false);
  const [spreadsheetId, setSpreadsheetId] = useState<string>(
    () => localStorage.getItem(SPREADSHEET_STORAGE_KEY) || ''
  );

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

  const isSyncingRef = useRef(false);

  const syncFromGoogleSheets = useCallback(
    async (token: string, preferredSheetId?: string) => {
      if (isSyncingRef.current) return;
      isSyncingRef.current = true;
      setIsLoadingData(true);
      setBusyMessage('กำลังโหลดข้อมูลจาก Google Sheets...');
      try {
        const storedId = preferredSheetId ?? localStorage.getItem(SPREADSHEET_STORAGE_KEY) ?? '';
        const sheetInfo = await findOrCreateSpreadsheet(token, storedId || undefined);
        localStorage.setItem(SPREADSHEET_STORAGE_KEY, sheetInfo.spreadsheetId);
        setSpreadsheetId(sheetInfo.spreadsheetId);

        const loaded = await loadAllData(token, sheetInfo.spreadsheetId);
        setDb(loaded);
      } catch (err) {
        if (err instanceof AuthExpiredError) {
          clearAccessToken();
          setIsGoogleConnected(false);
          await showWarning(
            'เซสชัน Google หมดอายุ',
            'กรุณากดเชื่อมต่อ Google Sheets ใหม่อีกครั้ง'
          );
        } else {
          console.error(err);
          await showError(
            'โหลดข้อมูลไม่สำเร็จ',
            err instanceof Error ? err.message : 'ไม่สามารถติดต่อ Google Sheets ได้'
          );
        }
      } finally {
        isSyncingRef.current = false;
        setIsLoadingData(false);
        setBusyMessage(null);
      }
    },
    []
  );

  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setGoogleUser(user);
        setIsGoogleConnected(true);
        syncFromGoogleSheets(token);
      },
      () => {
        setIsGoogleConnected(false);
      }
    );
    return () => unsubscribe();
  }, [syncFromGoogleSheets]);

  const handleGoogleSignIn = async (): Promise<string | null> => {
    setBusyMessage('กำลังเชื่อมต่อบัญชี Google...');
    try {
      const result = await googleSignIn();
      if (result) {
        setGoogleUser(result.user);
        setIsGoogleConnected(true);
        await syncFromGoogleSheets(result.accessToken);
        return result.accessToken;
      }
      return null;
    } catch (err) {
      if (err instanceof GoogleAuthError && err.helpHtml) {
        await Swal.fire({
          icon: 'error',
          title: 'เชื่อมต่อ Google ไม่สำเร็จ',
          html: err.helpHtml,
          confirmButtonText: 'รับทราบ',
          confirmButtonColor: '#0C7C82',
        });
      } else {
        await showError(
          'เชื่อมต่อ Google ไม่สำเร็จ',
          err instanceof Error ? err.message : 'กรุณาลองใหม่อีกครั้ง'
        );
      }
      return null;
    } finally {
      setBusyMessage(null);
    }
  };

  const handlePromptExistingSheet = async () => {
    const token = getAccessToken();
    if (!token) return;
    const result = await Swal.fire({
      title: 'เชื่อมต่อ Google Sheets เดิม',
      input: 'text',
      inputLabel: 'วางลิงก์ (URL) หรือ Spreadsheet ID ของโรงเรียน',
      inputValue: spreadsheetId,
      inputPlaceholder: 'https://docs.google.com/spreadsheets/d/...',
      showCancelButton: true,
      confirmButtonText: 'เชื่อมต่อ',
      cancelButtonText: 'ยกเลิก',
      confirmButtonColor: '#0C7C82',
    });
    if (result.isConfirmed && result.value) {
      const extracted = extractSpreadsheetId(String(result.value));
      if (extracted) {
        localStorage.setItem(SPREADSHEET_STORAGE_KEY, extracted);
        await syncFromGoogleSheets(token, extracted);
        await showSuccess('เชื่อมต่อไฟล์ Google Sheets สำเร็จ');
      }
    }
  };

  const ensureConnectedOrPrompt = async (): Promise<string | null> => {
    const existing = getAccessToken();
    if (existing) return existing;

    const ok = await confirmAction(
      'กรุณาเชื่อมต่อ Google Sheets',
      'ระบบต้องใช้สิทธิ์ Google Sheets เพื่ออ่านและบันทึกข้อมูล ต้องการเชื่อมต่อบัญชี Google ตอนนี้หรือไม่?',
      'เชื่อมต่อ Google Sheets'
    );
    if (!ok) return null;
    return handleGoogleSignIn();
  };

  const runDbTask = async (
    message: string,
    task: (token: string, sheetId: string) => Promise<void>,
    successTitle = 'บันทึกข้อมูลสำเร็จ'
  ) => {
    const token = await ensureConnectedOrPrompt();
    if (!token || !spreadsheetId) return;

    setBusyMessage(message);
    try {
      await task(token, spreadsheetId);
      if (successTitle) {
        await showSuccess(successTitle);
      }
    } catch (err) {
      if (err instanceof AuthExpiredError) {
        clearAccessToken();
        setIsGoogleConnected(false);
        await showWarning('เซสชัน Google หมดอายุ', 'กรุณาเชื่อมต่อ Google Sheets ใหม่อีกครั้ง');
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
  const handleTeacherLogin = async (username: string, password: string) => {
    const token = await ensureConnectedOrPrompt();
    if (!token) return;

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

    setTeacherTab('dashboard');
    setSession({ role: 'teacher', teacher: matched });
    await showSuccess(`ยินดีต้อนรับ คุณครู${matched.fullName}`);
  };

  const handleOpenAdminModal = async () => {
    const token = await ensureConnectedOrPrompt();
    if (!token) return;
    setAdminPinModalOpen(true);
  };

  const handleVerifyAdminPin = async (enteredPin: string): Promise<boolean> => {
    const currentPin = db.settings.adminPin || '000000';
    if (enteredPin !== currentPin) {
      return false;
    }
    setAdminPinModalOpen(false);
    setAdminTab('dashboard');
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
    await runDbTask('กำลังบันทึกการตั้งค่าระบบ...', async (token, sheetId) => {
      await saveSettings(token, sheetId, newSettings);
      setDb((prev) => ({ ...prev, settings: newSettings }));
    });
  };

  const handleChangeSpreadsheet = async (newId: string) => {
    const token = await ensureConnectedOrPrompt();
    if (!token) return;
    localStorage.setItem(SPREADSHEET_STORAGE_KEY, newId);
    await syncFromGoogleSheets(token, newId);
    await showSuccess('เชื่อมต่อไฟล์ Google Sheets สำเร็จ');
  };

  const handleResetAllData = async () => {
    await runDbTask(
      'กำลังลบข้อมูลทั้งหมดใน Google Sheets...',
      async (token, sheetId) => {
        const pin = db.settings.adminPin || '000000';
        await resetAllDatabase(token, sheetId, pin);
        setDb({
          ...EMPTY_DATABASE,
          settings: { ...EMPTY_DATABASE.settings, adminPin: pin },
        });
        setSelectedAdminYearId('');
      },
      'ล้างข้อมูลทั้งหมดเรียบร้อยแล้ว'
    );
  };

  const handleSaveAcademicYears = async (years: AcademicYear[], newActiveId: string) => {
    await runDbTask('กำลังบันทึกข้อมูลปีการศึกษา...', async (token, sheetId) => {
      const nextSettings: SystemSettings = {
        ...db.settings,
        activeAcademicYearId: newActiveId,
      };
      await saveAcademicYears(token, sheetId, years);
      await saveSettings(token, sheetId, nextSettings);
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
    await runDbTask('กำลังบันทึกข้อมูลชั้นเรียน...', async (token, sheetId) => {
      await saveGradeLevels(token, sheetId, items);
      setDb((prev) => ({ ...prev, gradeLevels: items }));
    });
  };

  const handleSaveClassrooms = async (items: Classroom[]) => {
    await runDbTask('กำลังบันทึกข้อมูลห้องเรียน...', async (token, sheetId) => {
      await saveClassrooms(token, sheetId, items);
      setDb((prev) => ({ ...prev, classrooms: items }));
    });
  };

  const handleSaveTeachers = async (items: Teacher[]) => {
    await runDbTask('กำลังบันทึกข้อมูลครู...', async (token, sheetId) => {
      await saveTeachers(token, sheetId, items);
      setDb((prev) => ({ ...prev, teachers: items }));
    });
  };

  const handleSaveHomeroomTeachers = async (items: HomeroomTeacher[]) => {
    await runDbTask('กำลังบันทึกข้อมูลครูประจำชั้น...', async (token, sheetId) => {
      await saveHomeroomTeachers(token, sheetId, items);
      setDb((prev) => ({ ...prev, homeroomTeachers: items }));
    });
  };

  const handleSaveStudents = async (items: Student[]) => {
    await runDbTask('กำลังบันทึกข้อมูลนักเรียน...', async (token, sheetId) => {
      await saveStudents(token, sheetId, items);
      setDb((prev) => ({ ...prev, students: items }));
    });
  };

  const handleSaveMilkRecords = async (items: MilkRecord[]) => {
    await runDbTask('กำลังบันทึกการดื่มนมลง Google Sheets...', async (token, sheetId) => {
      await saveMilkRecords(token, sheetId, items);
      setDb((prev) => ({ ...prev, milkRecords: items }));
    });
  };

  // --- Navigation Definitions ---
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

  return (
    <>
      <LoadingOverlay visible={Boolean(busyMessage)} message={busyMessage || ''} />

      {!session ? (
        <>
          <LoginScreen
            settings={db.settings}
            isGoogleConnected={isGoogleConnected}
            isLoadingData={isLoadingData}
            googleUserEmail={googleUser?.email}
            activeYearName={activeAcademicYear?.name}
            onGoogleSignIn={handleGoogleSignIn}
            onRefreshData={() => {
              const t = getAccessToken();
              if (t) syncFromGoogleSheets(t);
            }}
            onConnectExistingSheet={handlePromptExistingSheet}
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
          userName={googleUser?.displayName || googleUser?.email || 'ผู้ดูแลระบบ'}
          settings={db.settings}
          navItems={adminNavItems}
          mobileShortcutIds={['dashboard', 'classes', 'teachers', 'students', 'reports']}
          activeTab={adminTab}
          onTabChange={(id) => setAdminTab(id as AdminTab)}
          academicYears={db.academicYears}
          selectedAcademicYearId={adminSelectedYear?.id || ''}
          onSelectAcademicYear={setSelectedAdminYearId}
          canSwitchAcademicYear={true}
          onRefresh={() => {
            const t = getAccessToken();
            if (t) syncFromGoogleSheets(t);
          }}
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
                isLoading={isLoadingData}
              />
            )}
            {adminTab === 'settings' && (
              <SystemSettingsView
                settings={db.settings}
                spreadsheetId={spreadsheetId}
                onUpdateSettings={handleUpdateSettings}
                onChangeSpreadsheet={handleChangeSpreadsheet}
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
      ) : (
        <AppShell
          roleLabel="ครูผู้สอน"
          userName={session.teacher.fullName}
          settings={db.settings}
          navItems={teacherNavItems}
          mobileShortcutIds={['dashboard', 'milk-check', 'reports']}
          activeTab={teacherTab}
          onTabChange={(id) => setTeacherTab(id as TeacherTab)}
          academicYears={db.academicYears}
          selectedAcademicYearId={activeAcademicYear?.id || ''}
          canSwitchAcademicYear={false}
          onRefresh={() => {
            const t = getAccessToken();
            if (t) syncFromGoogleSheets(t);
          }}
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
                teacher={session.teacher}
                academicYearId={activeAcademicYear?.id || ''}
                isLoading={isLoadingData}
                onGoToMilkCheck={() => setTeacherTab('milk-check')}
              />
            )}
            {teacherTab === 'milk-check' && (
              <MilkCheckView
                db={db}
                teacher={session.teacher}
                academicYearId={activeAcademicYear?.id || ''}
                onSaveMilkRecords={handleSaveMilkRecords}
              />
            )}
            {teacherTab === 'reports' && (
              <PrintReportsView
                db={db}
                academicYear={activeAcademicYear}
                restrictToTeacherId={session.teacher.id}
              />
            )}
          </Suspense>
        </AppShell>
      )}
    </>
  );
}
