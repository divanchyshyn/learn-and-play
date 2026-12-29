const nb = {
  task: (gap: number, laid: number): string => `${gap} m i alt. ${laid} m er lagt.`,
  /** What happened: −8 is 8 m too short. */
  result: (off: number): string => (off === 0 ? 'Røret passer.' : off < 0 ? `${-off} m for kort.` : `${off} m for langt.`),
  /** The same line for the voice. */
  spoken: (line: string): string => line.replaceAll(' m ', ' meter '),
  scene: (gap: number, laid: number): string => `Et rør på ${laid} meter i en åpning på ${gap} meter`,
  level: (level: number): string => `Nivå ${level}`,
  help: 'Hjelp',
  next: 'Neste',
};

/** `typeof nb` makes sure that nothing is left out. */
const en: typeof nb = {
  task: (gap, laid) => `${gap} m in all. ${laid} m is laid.`,
  result: (off) => (off === 0 ? 'The pipe fits.' : off < 0 ? `${-off} m too short.` : `${off} m too long.`),
  spoken: (line) => line.replaceAll(' m ', ' metres '),
  scene: (gap, laid) => `A pipe of ${laid} metres in a gap of ${gap} metres`,
  level: (level) => `Level ${level}`,
  help: 'Help',
  next: 'Next',
};

export const WORDS = { nb, en };
