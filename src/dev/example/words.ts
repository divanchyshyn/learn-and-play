const nb = {
  task: (gap: number, laid: number): string => `${gap} m i alt. ${laid} m er lagt.`,
  solved: 'Røret passer.',
  /** The same line for the voice. */
  spoken: (line: string): string => line.replaceAll(' m ', ' meter '),
  scene: (gap: number, laid: number): string => `Et rør på ${laid} meter i en åpning på ${gap} meter`,
  level: (level: number): string => `Nivå ${level}`,
};

/** `typeof nb` makes sure that nothing is left out. */
const en: typeof nb = {
  task: (gap, laid) => `${gap} m in all. ${laid} m is laid.`,
  solved: 'The pipe fits.',
  spoken: (line) => line.replaceAll(' m ', ' metres '),
  scene: (gap, laid) => `A pipe of ${laid} metres in a gap of ${gap} metres`,
  level: (level) => `Level ${level}`,
};

export const WORDS = { nb, en };
