export const colors = {
  nightForest: '#0E1B13',
  deepForest: '#13301D',
  forest: '#20582F',
  fern: '#4E893E',
  moss: '#749647',
  solar: '#EBB838',
  mineral: '#494F43',
  earth: '#75593E',
  cream: '#F1ECD6',
  paper: '#FBF9EC',
  ink: '#131F16',
  line: 'rgba(31, 78, 45, 0.22)',
  fog: 'rgba(10, 30, 18, 0.44)',
} as const;

export const spacing = { xxs: 4, xs: 8, sm: 12, md: 16, lg: 20, xl: 24, xxl: 32, xxxl: 48 } as const;
export const type = {
  fieldLabel: { fontFamily: 'Courier', fontSize: 10, letterSpacing: 1.1, fontWeight: '700' as const },
  readout: { fontFamily: 'Courier', fontSize: 11, letterSpacing: 0.55, fontWeight: '700' as const },
  body: { fontSize: 15, lineHeight: 22 },
  specimen: { fontFamily: 'Georgia', fontSize: 25, lineHeight: 29, fontWeight: '600' as const },
} as const;
export const motion = {
  select: 220,
  resolve: 320,
  easing: { standard: [0.2, 0.8, 0.2, 1] as const },
} as const;
export const icon = { field: 16, control: 20, scan: 23 } as const;
