// Colores compartidos: cada área tiene siempre el mismo color en toda la app
import { AREAS } from './constants'

export const PALETA = ['#1FA3DF', '#22A06B', '#F59E0B', '#8B5CF6', '#E5484D', '#0EA5A4', '#EC4899', '#6366F1', '#84CC16', '#F97316']

export function colorArea(area) {
  if (!area) return '#94A3B8'
  const i = AREAS.indexOf(area)
  if (i >= 0) return PALETA[i % PALETA.length]
  let h = 0
  for (const ch of area) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return PALETA[h % PALETA.length]
}

// Mismo color, más clarito (alpha en hex: '1A' ≈ 10%, '33' ≈ 20%)
export const tenue = (hex, alpha = '1A') => `${hex}${alpha}`
