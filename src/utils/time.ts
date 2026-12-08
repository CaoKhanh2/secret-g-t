import type { EventStatus } from '../shared/types.ts';

export const STATUS_LABELS: Record<
  EventStatus,
  {
    label: string;
    shortDesc: string;
    badgeTone: string;
  }
> = {
  SETUP: {
    label: 'THIẾT LẬP',
    shortDesc: 'Ban tổ chức đang chuẩn bị danh sách người tham gia',
    badgeTone: 'text-stone-700',
  },
  WAITING: {
    label: 'CHỜ MỞ',
    shortDesc: 'Đã khoá danh sách, đang đếm ngược đến giờ mở bốc thăm',
    badgeTone: 'text-amber-700',
  },
  DRAWING: {
    label: 'ĐANG BỐC',
    shortDesc: 'Cổng bốc thăm đang mở cho người tham gia',
    badgeTone: 'text-emerald-700',
  },
  CLOSED: {
    label: 'ĐÃ ĐÓNG',
    shortDesc: 'Đã kết thúc lượt bốc, chờ đến giờ công bố kết quả',
    badgeTone: 'text-rose-700',
  },
  REVEALED: {
    label: 'CÔNG BỐ',
    shortDesc: 'Đã mở bảng công bố danh sách nhận quà ẩn danh',
    badgeTone: 'text-amber-600',
  },
};

/**
 * Formats an ISO timestamp string in Asia/Ho_Chi_Minh timezone (UTC+7).
 */
export function formatVNDateTime(iso: string | null | undefined): string {
  if (!iso) return 'Chưa đặt';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Không hợp lệ';

  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour12: false,
  }).format(d);
}

/**
 * Converts an ISO timestamp to `YYYY-MM-DDTHH:mm` in Asia/Ho_Chi_Minh timezone
 * for `<input type="datetime-local" />`.
 */
export function isoToVNDatetimeLocal(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';

  // Shift to UTC+7 (Asia/Ho_Chi_Minh has no DST, fixed +07:00)
  const vnTime = new Date(d.getTime() + 7 * 60 * 60 * 1000);
  return vnTime.toISOString().slice(0, 16);
}

/**
 * Parses a `YYYY-MM-DDTHH:mm` value from `<input type="datetime-local" />`
 * explicitly as Asia/Ho_Chi_Minh (+07:00) and returns a standard ISO string.
 */
export function vnDatetimeLocalToISO(localVal: string): string | null {
  if (!localVal || !localVal.trim()) return null;
  const normalized = localVal.length === 16 ? `${localVal}:00+07:00` : `${localVal}+07:00`;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

export interface CountdownBreakdown {
  totalMs: number;
  expired: boolean;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  formatted: string;
}

/**
 * Computes countdown remaining from synced server clock (`Date.now() + serverOffsetMs`).
 */
export function getCountdownBreakdown(
  targetIso: string | null | undefined,
  serverNowMs: number
): CountdownBreakdown {
  if (!targetIso) {
    return {
      totalMs: 0,
      expired: true,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      formatted: '00:00:00',
    };
  }

  const targetMs = Date.parse(targetIso);
  if (Number.isNaN(targetMs)) {
    return {
      totalMs: 0,
      expired: true,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      formatted: '00:00:00',
    };
  }

  const diff = Math.max(0, targetMs - serverNowMs);
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  const pad = (n: number) => String(n).padStart(2, '0');
  const formatted =
    days > 0
      ? `${days} ngày ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
      : `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;

  return {
    totalMs: diff,
    expired: diff <= 0,
    days,
    hours,
    minutes,
    seconds,
    formatted,
  };
}
