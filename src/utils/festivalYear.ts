import { AppDataState } from '../types';

export function resolveFestivalYear(appData?: Partial<AppDataState> | null): string {
  const direct = appData?.festivalYear;
  if (direct !== undefined && direct !== null && /^\d{4}$/.test(String(direct).trim())) {
    return String(direct).trim();
  }
  const text = `${appData?.dates || ''} ${appData?.festivalTitle || ''}`;
  const match = text.match(/(20\d{2})/);
  return match ? match[1] : '2026';
}

export function academicYearLabel(appData: Partial<AppDataState> | null | undefined, language: 'ja' | 'en'): string {
  const custom = appData?.siteTexts?.headerYear?.trim();
  if (custom) {
    if (language === 'ja') return custom;
    const digits = custom.match(/(20\d{2})/);
    return digits ? digits[1] : custom;
  }
  const year = resolveFestivalYear(appData);
  return language === 'en' ? year : `${year}年度`;
}

export function siteText(appData: Partial<AppDataState> | null | undefined, key: string): string {
  return appData?.siteTexts?.[key]?.trim() || '';
}
