/** The closed place somebody was sent home from, so that the base can say why. */
let slug: string | null = null;
export const askFor = (place: string | null): void => {
  slug = place;
};
export const askedFor = (): string | null => slug;
