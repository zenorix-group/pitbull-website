import { useEffect, useState } from 'react';
import { titleCase } from '@/lib/textCase';
import { loadCategories } from '@/page/user/others/HomeStorefront';

// The admin's active categories, shared by the header menu, search and the footer.
export default function usePbdCategories() {
  const [categories, setCategories] = useState([]);
  useEffect(() => {
    let active = true;
    // Same order as the design: executive, sports style, ESD, industrial, then any other.
    const rank = category => { const i = [/executive/i, /sport/i, /\besd\b|electrical/i, /industrial/i].findIndex(re => re.test(category.name)); return i < 0 ? 9 : i; };
    loadCategories().then(list => { if (active) setCategories([...list].sort((a, b) => rank(a) - rank(b)).map(category => ({ ...category, label: titleCase(category.name) }))); }).catch(() => {});
    return () => { active = false; };
  }, []);
  return categories;
}
