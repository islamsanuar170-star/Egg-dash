export type RivalStyle = 'greedy' | 'sneaky' | 'aggressive' | 'careful' | 'collector';

export interface RivalConfig {
  id: string;
  name: string;
  style: RivalStyle;
  color: string;
  hatColor: string;
  baseX: number;
  baseZ: number;
  maxZone: number;
  baseSpeed: number;
}

export const RIVALS: RivalConfig[] = [
  {
    id: 'rival_milo',
    name: 'Milo',
    style: 'greedy',
    color: '#ef4444',
    hatColor: '#facc15',
    baseX: -24,
    baseZ: 12,
    maxZone: 2,
    baseSpeed: 10.2,
  },
  {
    id: 'rival_nina',
    name: 'Nina',
    style: 'sneaky',
    color: '#8b5cf6',
    hatColor: '#38bdf8',
    baseX: -12,
    baseZ: 12,
    maxZone: 3,
    baseSpeed: 11.0,
  },
  {
    id: 'rival_toma',
    name: 'Toma',
    style: 'aggressive',
    color: '#f97316',
    hatColor: '#1f2937',
    baseX: 12,
    baseZ: 12,
    maxZone: 2,
    baseSpeed: 10.8,
  },
  {
    id: 'rival_zara',
    name: 'Zara',
    style: 'careful',
    color: '#10b981',
    hatColor: '#ffffff',
    baseX: 24,
    baseZ: 12,
    maxZone: 3,
    baseSpeed: 9.8,
  },
  {
    id: 'rival_rafi',
    name: 'Rafi',
    style: 'collector',
    color: '#0ea5e9',
    hatColor: '#f43f5e',
    baseX: 36,
    baseZ: 12,
    maxZone: 4,
    baseSpeed: 10.6,
  },
];
