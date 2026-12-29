/**
 * The languages of the app. Everything here is pure, so rules and words can use
 * it. Components use the hooks in `useLanguage.ts`.
 */

export const LANGUAGES = ['nb', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];

/** Something with a name in every language, such as `{ nb: 'Brua', en: 'Bridge' }`. */
export type Text = Readonly<Record<Language, string>>;

/** The same words in every language. Write `const en: typeof nb`, so that nothing can be left out. */
export type Words<T> = Readonly<Record<Language, T>>;

export const isLanguage = (value: unknown): value is Language => LANGUAGES.some((language) => language === value);

/** The language for a device where nobody has chosen one yet, from a tag such as `nn-NO`. */
export const deviceLanguage = (tag: string | undefined): Language =>
  ['nb', 'nn', 'no'].includes(tag?.toLowerCase().split(/[-_]/)[0] ?? '') ? 'nb' : 'en';

const LISTS: Readonly<Record<Language, Intl.ListFormat>> = {
  nb: new Intl.ListFormat('nb', { type: 'conjunction' }),
  en: new Intl.ListFormat('en-GB', { type: 'conjunction' }),
};

/** `A, B og C`, or `A, B and C`. */
export const listed = (language: Language, names: readonly string[]): string => LISTS[language].format(names);
