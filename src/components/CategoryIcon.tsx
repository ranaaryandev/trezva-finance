import {
  Briefcase,
  Building2,
  Car,
  CircleDot,
  Film,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Laptop,
  Plane,
  Receipt,
  Repeat,
  ShoppingBag,
  Sparkles,
  Tag,
  TrendingUp,
  Utensils,
  Wallet
} from 'lucide-react';

export const CATEGORY_ICON_NAMES = [
  'utensils',
  'car',
  'shopping-bag',
  'film',
  'graduation-cap',
  'heart-pulse',
  'receipt',
  'home',
  'plane',
  'sparkles',
  'repeat',
  'tag',
  'briefcase',
  'laptop',
  'building',
  'wallet',
  'trending-up',
  'gift',
  'circle-dot'
] as const;

export function CategoryIcon({ name, size = 18 }: { name: string; size?: number }) {
  switch (name) {
    case 'utensils': return <Utensils size={size} aria-hidden="true" />;
    case 'car': return <Car size={size} aria-hidden="true" />;
    case 'shopping-bag': return <ShoppingBag size={size} aria-hidden="true" />;
    case 'film': return <Film size={size} aria-hidden="true" />;
    case 'graduation-cap': return <GraduationCap size={size} aria-hidden="true" />;
    case 'heart-pulse': return <HeartPulse size={size} aria-hidden="true" />;
    case 'receipt': return <Receipt size={size} aria-hidden="true" />;
    case 'home': return <Home size={size} aria-hidden="true" />;
    case 'plane': return <Plane size={size} aria-hidden="true" />;
    case 'sparkles': return <Sparkles size={size} aria-hidden="true" />;
    case 'repeat': return <Repeat size={size} aria-hidden="true" />;
    case 'briefcase': return <Briefcase size={size} aria-hidden="true" />;
    case 'laptop': return <Laptop size={size} aria-hidden="true" />;
    case 'building': return <Building2 size={size} aria-hidden="true" />;
    case 'wallet': return <Wallet size={size} aria-hidden="true" />;
    case 'trending-up': return <TrendingUp size={size} aria-hidden="true" />;
    case 'gift': return <Gift size={size} aria-hidden="true" />;
    case 'circle-dot': return <CircleDot size={size} aria-hidden="true" />;
    default: return <Tag size={size} aria-hidden="true" />;
  }
}
