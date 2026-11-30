import { Classroom, GradeLevel } from '../types';

export function sortGradeLevels(grades: GradeLevel[]): GradeLevel[] {
  return [...grades].sort((a, b) => {
    const orderA = a.sortOrder > 0 ? a.sortOrder : Number.MAX_SAFE_INTEGER;
    const orderB = b.sortOrder > 0 ? b.sortOrder : Number.MAX_SAFE_INTEGER;
    if (orderA !== orderB) return orderA - orderB;
    return a.name.localeCompare(b.name, 'th');
  });
}

export function sortClassrooms(rooms: Classroom[]): Classroom[] {
  return [...rooms].sort((a, b) => {
    const orderA = a.sortOrder > 0 ? a.sortOrder : Number.MAX_SAFE_INTEGER;
    const orderB = b.sortOrder > 0 ? b.sortOrder : Number.MAX_SAFE_INTEGER;
    if (orderA !== orderB) return orderA - orderB;
    return a.displayName.localeCompare(b.displayName, 'th');
  });
}
