import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import './back-to-top.css';

// Share of the page scrolled before the button shows.
const SHOW_AT = 0.7;

/** Round button that appears near the bottom of the page; its ring shows how far down the page you are. */
export default function BackToTop() {
  const [{ visible, progress }, setScroll] = useState({ visible: false, progress: 0 });

  useEffect(() => {
    const update = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const progress = max > 0 ? Math.min(window.scrollY / max, 1) : 0;
      setScroll({ visible: progress >= SHOW_AT, progress });
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  const toTop = () => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  };

  return (
    <button type="button" className={`back-to-top${visible ? ' is-visible' : ''}`} onClick={toTop} aria-label="Back to top" title="Back to top">
      <svg className="back-to-top-ring" viewBox="0 0 52 52" aria-hidden="true">
        <circle cx="26" cy="26" r="24" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - progress * 100} />
      </svg>
      <ArrowUp size={22} aria-hidden="true" />
    </button>
  );
}
