// @ts-nocheck -- ported from the supplied sky-cinemas-3d-seats module
// SKY Cinemas palette (exact values from the design brief)
export const SKY = {
  midnight: '#081426',
  deep: '#102542',
  section: '#15365F',
  royal: '#1D4E89',
  interactive: '#2878C7',
  steel: '#5798D4',
  soft: '#A9C9E8',
  gold: '#D6B875',
};

// Seat state colours. Standard "available" is Sapphire Blue (Interactive Blue).
export const SEAT_COLORS = {
  available: '#35d0e0',
  selected: '#3fe0a8',
  booked: '#3B414C',
  vip: '#9d72f2',
  family: '#ffdb6b',
  unavailable: '#7B8494',
};

export const CATEGORY_META = {
  standard: { label: 'General seat', color: SEAT_COLORS.available },
  vip: { label: 'VIP recliner', color: SEAT_COLORS.vip },
  family: { label: 'Family seat', color: SEAT_COLORS.family },
};

export { formatKWD } from '@/lib/currency';
