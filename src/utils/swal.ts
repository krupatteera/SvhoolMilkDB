import Swal from 'sweetalert2';

export const showSuccess = (title: string, text?: string) => {
  return Swal.fire({
    icon: 'success',
    title,
    text,
    confirmButtonText: 'ตกลง',
    confirmButtonColor: '#0C7C82',
    timer: text ? undefined : 1800,
    timerProgressBar: !text,
  });
};

export const showError = (title: string, text?: string) => {
  return Swal.fire({
    icon: 'error',
    title,
    text,
    confirmButtonText: 'ปิด',
    confirmButtonColor: '#D32F2F',
  });
};

export const showWarning = (title: string, text?: string) => {
  return Swal.fire({
    icon: 'warning',
    title,
    text,
    confirmButtonText: 'รับทราบ',
    confirmButtonColor: '#F57C00',
  });
};

export const confirmDelete = async (title: string, text: string): Promise<boolean> => {
  const result = await Swal.fire({
    icon: 'warning',
    title,
    text,
    showCancelButton: true,
    confirmButtonText: 'ยืนยันการลบ',
    cancelButtonText: 'ยกเลิก',
    confirmButtonColor: '#D32F2F',
    cancelButtonColor: '#64748b',
    reverseButtons: true,
    focusCancel: true,
  });
  return result.isConfirmed;
};

export const confirmAction = async (
  title: string,
  text: string,
  confirmButtonText = 'ยืนยันดำเนินการ',
  confirmButtonColor = '#0C7C82'
): Promise<boolean> => {
  const result = await Swal.fire({
    icon: 'question',
    title,
    text,
    showCancelButton: true,
    confirmButtonText,
    cancelButtonText: 'ยกเลิก',
    confirmButtonColor,
    cancelButtonColor: '#64748b',
    reverseButtons: true,
  });
  return result.isConfirmed;
};

export const confirmLogout = async (): Promise<boolean> => {
  const result = await Swal.fire({
    icon: 'question',
    title: 'ออกจากระบบ?',
    text: 'คุณต้องการออกจากระบบใช่หรือไม่',
    showCancelButton: true,
    confirmButtonText: 'ออกจากระบบ',
    cancelButtonText: 'อยู่ต่อ',
    confirmButtonColor: '#EF5350',
    cancelButtonColor: '#64748b',
    reverseButtons: true,
  });
  return result.isConfirmed;
};
