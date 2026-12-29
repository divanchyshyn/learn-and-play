const nb = {
  app: 'Lek og lær',
  workshop: 'Verkstedet',
  toBase: 'Til basen',
  loading: 'Henter …',
  empty: { title: 'Her er det tomt', text: 'Denne siden finnes ikke.' },
  stopped: { title: 'Noe stoppet opp', text: 'Kronene dine er trygge.', again: 'Prøv igjen' },
};

const en: typeof nb = {
  app: 'Learn and Play',
  workshop: 'Workshop',
  toBase: 'To the base',
  loading: 'Loading …',
  empty: { title: 'Nothing here', text: 'This page does not exist.' },
  stopped: { title: 'Something stopped', text: 'Your kroner are safe.', again: 'Try again' },
};

export const WORDS = { nb, en };
