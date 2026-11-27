import {
  Zap,
  Wrench,
  Paintbrush,
  Hammer,
  Sparkles,
  Home,
} from 'lucide-react';
import type { Profession } from '../../types/index.ts';

interface ProfessionIconProps {
  profession: Profession;
  size?: number;
  className?: string;
}

const ICON_MAP = {
  electrician: Zap,
  plumber: Wrench,
  painter: Paintbrush,
  carpenter: Hammer,
  decorator: Sparkles,
  household_helper: Home,
} as const;

export function ProfessionIcon({ profession, size = 20, className = '' }: ProfessionIconProps) {
  const Icon = ICON_MAP[profession];
  return <Icon size={size} className={className} strokeWidth={1.85} aria-hidden="true" />;
}
