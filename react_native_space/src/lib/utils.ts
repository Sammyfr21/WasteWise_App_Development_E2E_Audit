import { TimeSlot, WasteCategory, ReportCategory, RequestStatus, ReportStatus, PaymentStatus } from '../types';
import type { ComponentProps } from 'react';
import type Ionicons from '@react-native-vector-icons/ionicons';
import type MaterialDesignIcons from '@react-native-vector-icons/material-design-icons';

type IoniconsName = ComponentProps<typeof Ionicons>['name'];
type MDIName = ComponentProps<typeof MaterialDesignIcons>['name'];

export const COMMUNITIES = ['Tarkwa', 'Prestea', 'Takoradi', 'Accra', 'Sekondi', 'Bogoso'] as const;

export const WASTE_CATEGORIES: { key: WasteCategory; label: string; icon: MDIName }[] = [
  { key: 'plastic', label: 'Plastic', icon: 'bottle-soda-outline' },
  { key: 'paper', label: 'Paper & Cardboard', icon: 'package-variant' },
  { key: 'metal', label: 'Metal', icon: 'silverware-fork-knife' },
  { key: 'glass', label: 'Glass', icon: 'glass-fragile' },
  { key: 'organic', label: 'Organic', icon: 'food-apple-outline' },
  { key: 'general', label: 'General', icon: 'trash-can-outline' },
  { key: 'e_waste', label: 'E-Waste', icon: 'laptop' },
  { key: 'mixed', label: 'Mixed', icon: 'recycle' },
];

export const REPORT_CATEGORIES: { key: ReportCategory; label: string; icon: IoniconsName }[] = [
  { key: 'illegal_dumping', label: 'Illegal Dumping', icon: 'trash' },
  { key: 'overflowing_bin', label: 'Overflowing Bin', icon: 'trash-bin' },
  { key: 'uncollected_waste', label: 'Uncollected Waste', icon: 'time' },
  { key: 'dirty_area', label: 'Dirty Area', icon: 'sad' },
  { key: 'blocked_drainage', label: 'Blocked Drainage', icon: 'water' },
  { key: 'other', label: 'Other', icon: 'alert-circle' },
];

export const TIME_SLOTS: { key: TimeSlot; label: string; range: string }[] = [
  { key: 'morning', label: 'Morning', range: '7:00 AM – 10:00 AM' },
  { key: 'midday', label: 'Midday', range: '10:00 AM – 1:00 PM' },
  { key: 'afternoon', label: 'Afternoon', range: '1:00 PM – 4:00 PM' },
];

export const REQUEST_STEPS: RequestStatus[] = ['pending', 'approved', 'assigned', 'on_the_way', 'in_progress', 'collected', 'completed'];

// Keep in step with public.normalize_phone() in supabase_launch_fixes.sql.
export function normalizePhone(value: string): string {
  const phone = value.replace(/[\s()-]/g, '');
  if (/^0\d{9}$/.test(phone)) return `+233${phone.slice(1)}`;
  if (/^233\d{9}$/.test(phone)) return `+${phone}`;
  return phone;
}

export function isValidPhone(value: string): boolean {
  return /^\+233\d{9}$/.test(normalizePhone(value));
}

export const PHONE_ERROR = 'Enter a Ghana phone number, like 0241234567 or +233241234567.';

export function formatStatus(status: string): string {
  return (status ?? '').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  try {
    return new Date(dateStr).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch { return '—'; }
}

export function formatDateTime(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  try {
    return new Date(dateStr).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch { return '—'; }
}

export function relativeTime(dateStr: string | null | undefined): string {
  if (!dateStr) return '';
  try {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days < 7) return `${days}d ago`;
    return formatDate(dateStr);
  } catch { return ''; }
}

export function getWasteCategoryInfo(cat: WasteCategory | string) {
  return WASTE_CATEGORIES.find(c => c.key === cat) ?? WASTE_CATEGORIES[5];
}

export function getReportCategoryInfo(cat: ReportCategory | string) {
  return REPORT_CATEGORIES.find(c => c.key === cat) ?? REPORT_CATEGORIES[5];
}

export function getTimeSlotInfo(slot: TimeSlot | string) {
  return TIME_SLOTS.find(s => s.key === slot) ?? TIME_SLOTS[0];
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export const TIPS: string[] = [
  'Rinse plastic containers before recycling to avoid contamination.',
  'Composting food scraps reduces landfill waste by up to 30%.',
  'Sachet water bags (pure water) are recyclable LDPE plastic.',
  'Separate your waste at home into organic and non-organic bins.',
  'E-waste contains valuable metals — never burn old electronics.',
  'Glass can be recycled indefinitely without losing quality.',
  'Reuse carrier bags or switch to a reusable shopping bag.',
  'Metal cans are 100% recyclable and can be reused within 60 days.',
  'Flatten cardboard boxes before disposal to save collection space.',
  'Avoid burning waste — it releases toxic fumes into your community.',
  'Set up a home compost bin for fruit peels and food waste.',
  'Old newspapers can be recycled into tissue paper and packaging.',
  'Report illegal dumping to protect your community waterways.',
  'Clean drains regularly to prevent flooding during the rainy season.',
  'Plastic bottles take over 450 years to decompose naturally.',
  'Support local recyclers by sorting your recyclables.',
  'Use rechargeable batteries to reduce hazardous waste.',
  'Share excess food with neighbours instead of throwing it away.',
  'Aluminium foil can be recycled — just clean and ball it up.',
  'Broken electronics should go to e-waste drop-off points.',
  'Organic waste makes excellent fertiliser for home gardens.',
  'Keep a small recycling bin in your kitchen for daily sorting.',
  'Paint and chemicals should never be poured down drains.',
  'Donate old clothes and textiles instead of discarding them.',
  'Community clean-ups make a visible difference in just one day.',
  'Reduce single-use plastic by carrying your own water bottle.',
  'Properly dispose of used cooking oil — it pollutes waterways.',
  'Tree planting offsets carbon from waste decomposition.',
  'Report overflowing public bins to your local assembly.',
  'Every small action counts — teach children to sort waste early.',
];

export function getTipOfDay(): string {
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000);
  return TIPS[dayOfYear % TIPS.length] ?? TIPS[0];
}
