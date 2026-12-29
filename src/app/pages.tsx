import { useWords } from '../language/useLanguage';
import { buttonClass } from '../ui';
import { Message } from './Message';
import { Link } from './router';
import { WORDS } from './words';

export function NotFoundPage() {
  const t = useWords(WORDS);
  return (
    <Message {...t.empty}>
      <Link to={{ page: 'home' }} className={buttonClass('primary')}>{t.toBase}</Link>
    </Message>
  );
}
