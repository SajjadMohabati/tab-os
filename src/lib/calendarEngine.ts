// Triple Calendar Engine: Jalali (شمسی) + Gregorian (میلادی) + Hijri (قمری)
// Includes Iranian occasions, holidays, and full 3-way date conversion

export interface JalaliDate {
  jy: number;
  jm: number; // 1..12
  jd: number; // 1..31
}

export interface HijriDate {
  hy: number;
  hm: number; // 1..12
  hd: number; // 1..30
}

export interface GregorianDate {
  gy: number;
  gm: number; // 1..12
  gd: number; // 1..31
}

export const JALALI_MONTHS_FA = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
];

export const JALALI_MONTHS_EN = [
  "Farvardin",
  "Ordibehesht",
  "Khordad",
  "Tir",
  "Mordad",
  "Shahrivar",
  "Mehr",
  "Aban",
  "Azar",
  "Dey",
  "Bahman",
  "Esfand",
];

export const GREGORIAN_MONTHS_EN = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export const GREGORIAN_MONTHS_SHORT_EN = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export const GREGORIAN_MONTHS_FA = [
  "ژانویه",
  "فوریه",
  "مارس",
  "آوریل",
  "مه",
  "ژوئن",
  "ژوئیه",
  "اوت",
  "سپتامبر",
  "اکتبر",
  "نوامبر",
  "دسامبر",
];

export const HIJRI_MONTHS_FA = [
  "محرم",
  "صفر",
  "ربیع‌الاول",
  "ربیع‌الثانی",
  "جمادی‌الاول",
  "جمادی‌الثانی",
  "رجب",
  "شعبان",
  "رمضان",
  "شوال",
  "ذی‌القعده",
  "ذی‌الحجه",
];

export const HIJRI_MONTHS_EN = [
  "Muharram",
  "Safar",
  "Rabi' I",
  "Rabi' II",
  "Jumada I",
  "Jumada II",
  "Rajab",
  "Sha'ban",
  "Ramadan",
  "Shawwal",
  "Dhu al-Qi'dah",
  "Dhu al-Hijjah",
];

export const SATURDAY_WEEKDAYS_FA = ["ش", "ی", "د", "س", "چ", "پ", "ج"];
export const SATURDAY_WEEKDAYS_EN = ["Sa", "Su", "Mo", "Tu", "We", "Th", "Fr"];
export const SUNDAY_WEEKDAYS_EN = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
export const SUNDAY_WEEKDAYS_FA = ["ی", "د", "س", "چ", "پ", "ج", "ش"];

export const WEEKDAYS_FULL_FA = [
  "یکشنبه",
  "دوشنبه",
  "سه‌شنبه",
  "چهارشنبه",
  "پنجشنبه",
  "جمعه",
  "شنبه",
];

export const WEEKDAYS_FULL_EN = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

// Key Iranian Jalali & Hijri occasions
const JALALI_OCCASIONS: Record<
  string,
  { fa: string; en: string; holiday?: boolean }
> = {
  "1-1": { fa: "جشن نوروز و آغاز سال نو", en: "Nowruz — Persian New Year", holiday: true },
  "1-2": { fa: "عید نوروز", en: "Nowruz Holiday", holiday: true },
  "1-3": { fa: "عید نوروز", en: "Nowruz Holiday", holiday: true },
  "1-4": { fa: "عید نوروز", en: "Nowruz Holiday", holiday: true },
  "1-12": { fa: "روز جمهوری اسلامی", en: "Islamic Republic Day", holiday: true },
  "1-13": { fa: "جشن سیزده‌بدر (روز طبیعت)", en: "Sizdah Bedar (Nature Day)", holiday: true },
  "2-12": { fa: "روز معلم", en: "Teacher's Day" },
  "3-14": { fa: "رحلت امام خمینی", en: "Imam Khomeini Memorial", holiday: true },
  "3-15": { fa: "قیام ۱۵ خرداد", en: "15 Khordad", holiday: true },
  "4-13": { fa: "جشن تیرگان", en: "Tirgan Festival" },
  "5-17": { fa: "روز خبرنگار", en: "Journalist's Day" },
  "6-1": { fa: "روز پزشک", en: "Doctor's Day" },
  "6-22": { fa: "روز برنامه‌نویس", en: "Programmers' Day" },
  "7-16": { fa: "جشن مهرگان", en: "Mehregan Festival" },
  "8-7": { fa: "روز کوروش بزرگ", en: "Cyrus the Great Day" },
  "9-16": { fa: "روز دانشجو", en: "Student's Day" },
  "9-30": { fa: "شب یلدا (چله)", en: "Yalda Night" },
  "11-22": { fa: "پیروزی انقلاب اسلامی", en: "Revolution Day", holiday: true },
  "12-5": { fa: "روز مهندس", en: "Engineer's Day" },
  "12-29": { fa: "ملی شدن صنعت نفت", en: "Oil Nationalization Day", holiday: true },
};

const HIJRI_OCCASIONS: Record<
  string,
  { fa: string; en: string; holiday?: boolean }
> = {
  "1-9": { fa: "تاسوعای حسینی", en: "Tasua", holiday: true },
  "1-10": { fa: "عاشورای حسینی", en: "Ashura", holiday: true },
  "2-20": { fa: "اربعین حسینی", en: "Arba'een", holiday: true },
  "3-17": { fa: "میلاد پیامبر اکرم (ص)", en: "Prophet's Birthday", holiday: true },
  "7-13": { fa: "ولادت حضرت علی (ع) و روز پدر", en: "Imam Ali Birthday / Father's Day", holiday: true },
  "7-27": { fa: "عید مبعث", en: "Mab'ath", holiday: true },
  "8-15": { fa: "نیمه شعبان", en: "Mid-Sha'ban", holiday: true },
  "9-1": { fa: "آغاز ماه مبارک رمضان", en: "Start of Ramadan" },
  "9-21": { fa: "شهادت حضرت علی (ع)", en: "Imam Ali Martyrdom", holiday: true },
  "10-1": { fa: "عید سعید فطر", en: "Eid al-Fitr", holiday: true },
  "12-10": { fa: "عید سعید قربان", en: "Eid al-Adha", holiday: true },
  "12-18": { fa: "عید سعید غدیر خم", en: "Eid al-Ghadir", holiday: true },
};

export function toJalali(gy: number, gm: number, gd: number): JalaliDate {
  const g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  const gy2 = gm > 2 ? gy + 1 : gy;
  let days =
    355666 +
    365 * gy +
    Math.floor((gy2 + 3) / 4) -
    Math.floor((gy2 + 99) / 100) +
    Math.floor((gy2 + 399) / 400) +
    gd +
    g_d_m[gm - 1];
  let jy = -1595 + 33 * Math.floor(days / 12053);
  days %= 12053;
  jy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    jy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  const jm =
    days < 186 ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30);
  const jd = 1 + (days < 186 ? days % 31 : (days - 186) % 30);
  return { jy, jm, jd };
}

export function toGregorian(jy: number, jm: number, jd: number): GregorianDate {
  const jy1 = jy + 1595;
  let days =
    -355668 +
    365 * jy1 +
    Math.floor(jy1 / 33) * 8 +
    Math.floor(((jy1 % 33) + 3) / 4) +
    jd +
    (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
  let gy = 400 * Math.floor(days / 146097);
  days %= 146097;
  if (days > 36524) {
    gy += 100 * Math.floor(--days / 36524);
    days %= 36524;
    if (days >= 365) days++;
  }
  gy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    gy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  let gd = days + 1;
  const sal_a = [
    0,
    31,
    (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0 ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ];
  let gm = 0;
  for (gm = 1; gm <= 12 && gd > sal_a[gm]; gm++) {
    gd -= sal_a[gm];
  }
  return { gy, gm, gd };
}

// Kuwaiti / Tabular Islamic Hijri Conversion (accurate & fast, zero external deps)
function gregorianToJdn(gy: number, gm: number, gd: number): number {
  const a = Math.floor((14 - gm) / 12);
  const y = gy + 4800 - a;
  const m = gm + 12 * a - 3;
  return (
    gd +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

function jdnToGregorian(jdn: number): GregorianDate {
  const a = jdn + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  const gd = e - Math.floor((153 * m + 2) / 5) + 1;
  const gm = m + 3 - 12 * Math.floor(m / 10);
  const gy = 100 * b + d - 4800 + Math.floor(m / 10);
  return { gy, gm, gd };
}

export function toHijri(gy: number, gm: number, gd: number): HijriDate {
  // Prefer browser's built-in Umm al-Qura Hijri calendar when supported
  try {
    const dt = new Date(Date.UTC(gy, gm - 1, gd, 12, 0, 0));
    const parts = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", {
      year: "numeric",
      month: "numeric",
      day: "numeric",
      timeZone: "UTC",
    }).formatToParts(dt);
    const hy = parseInt(parts.find((p) => p.type === "year")?.value || "", 10);
    const hm = parseInt(parts.find((p) => p.type === "month")?.value || "", 10);
    const hd = parseInt(parts.find((p) => p.type === "day")?.value || "", 10);
    if (hy > 1300 && hm >= 1 && hm <= 12 && hd >= 1 && hd <= 30) {
      return { hy, hm, hd };
    }
  } catch {
    // fallback to tabular algorithm below
  }

  const jd = gregorianToJdn(gy, gm, gd);
  let l = jd - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j =
    Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) +
    Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l =
    l -
    Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
    Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
    29;
  const hm = Math.floor((24 * l) / 709);
  const hd = l - Math.floor((709 * hm) / 24);
  const hy = 30 * n + j - 30;
  return { hy, hm, hd };
}

export function hijriToGregorian(
  hy: number,
  hm: number,
  hd: number
): GregorianDate {
  const jdn =
    Math.floor((11 * hy + 3) / 30) +
    354 * hy +
    30 * hm -
    Math.floor((hm - 1) / 2) +
    hd +
    1948440 -
    385;
  return jdnToGregorian(jdn);
}

export function getHijriMonthLength(hy: number, hm: number): number {
  const d1 = hijriToGregorian(hy, hm, 1);
  const nextHy = hm === 12 ? hy + 1 : hy;
  const nextHm = hm === 12 ? 1 : hm + 1;
  const d2 = hijriToGregorian(nextHy, nextHm, 1);
  const diff = Math.round(
    (Date.UTC(d2.gy, d2.gm - 1, d2.gd) - Date.UTC(d1.gy, d1.gm - 1, d1.gd)) /
      86_400_000
  );
  return diff === 29 || diff === 30 ? diff : hm % 2 === 1 ? 30 : 29;
}

export function isLeapJalaliYear(jy: number): boolean {
  const g1 = toGregorian(jy, 12, 30);
  const back = toJalali(g1.gy, g1.gm, g1.gd);
  return back.jy === jy && back.jm === 12 && back.jd === 30;
}

export function getJalaliMonthLength(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isLeapJalaliYear(jy) ? 30 : 29;
}

export function getSaturdayOffset(gy: number, gm: number, gd: number): number {
  const jsDay = new Date(gy, gm - 1, gd).getDay(); // 0=Sun..6=Sat
  return (jsDay + 1) % 7; // Sat=0, Sun=1, ..., Fri=6
}

export function dateToTriple(date: Date): {
  jalali: JalaliDate;
  gregorian: GregorianDate;
  hijri: HijriDate;
  weekdayIndex: number;
} {
  const gy = date.getFullYear();
  const gm = date.getMonth() + 1;
  const gd = date.getDate();
  return {
    jalali: toJalali(gy, gm, gd),
    gregorian: { gy, gm, gd },
    hijri: toHijri(gy, gm, gd),
    weekdayIndex: date.getDay(),
  };
}

export function getDayOccasion(
  j: JalaliDate,
  h: HijriDate
): { fa: string; en: string; holiday?: boolean } | null {
  const jKey = `${j.jm}-${j.jd}`;
  if (JALALI_OCCASIONS[jKey]) return JALALI_OCCASIONS[jKey];
  const hKey = `${h.hm}-${h.hd}`;
  if (HIJRI_OCCASIONS[hKey]) return HIJRI_OCCASIONS[hKey];
  return null;
}
