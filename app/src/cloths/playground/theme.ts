export interface Theme {
  id: string;
  name: string;
  bg: string;
  ink: string;
  muted: string;
  paper: string;
  line: string;
  dark: string;
  orange: string;
  yellow: string;
  blue: string;
  mint: string;
  pink: string;
  violet: string;
}

const studio: Theme = {
  id: 'studio',
  name: '奶油',
  bg: '#F5F3EB',
  ink: '#191923',
  muted: '#686860',
  paper: '#FFFEF9',
  line: '#DDDCD3',
  dark: '#22222F',
  orange: '#FF6037',
  yellow: '#FFD33F',
  blue: '#97ABFF',
  mint: '#52DBAF',
  pink: '#FF99BA',
  violet: '#C2A2FF',
};
export const themes: Theme[] = [
  studio,
  {
    ...studio,
    id: 'pool',
    name: '泳池',
    bg: '#D5F2F8',
    ink: '#09223D',
    muted: '#3B6173',
    paper: '#F6FFFF',
    line: '#B0D9E7',
    dark: '#102A49',
    orange: '#FF8569',
    yellow: '#DBF95F',
    blue: '#7DC3FF',
    mint: '#51E4E4',
    pink: '#FFB697',
    violet: '#9C99FF',
  },
  {
    ...studio,
    id: 'plum',
    name: '莓果',
    bg: '#FBE2EE',
    ink: '#301631',
    muted: '#76526F',
    paper: '#FFF8F9',
    line: '#EBC6D8',
    dark: '#361D40',
    orange: '#FF677D',
    yellow: '#FFBA64',
    blue: '#A69DFF',
    mint: '#C3F371',
    pink: '#FF98D9',
    violet: '#D690FC',
  },
];

export const themeFor = (id?: string) => themes.find((item) => item.id === id) ?? studio;
export const palette = (t: Theme) => [t.orange, t.yellow, t.mint, t.blue, t.violet, t.pink];
export const row = { flexDirection: 'row', alignItems: 'center' } as const;
export const center = { alignItems: 'center', justifyContent: 'center' } as const;
export const mono = { fontFamily: 'monospace', fontWeight: 'bold', includeFontPadding: false } as const;
export const heavy = { fontWeight: '900', includeFontPadding: false } as const;
