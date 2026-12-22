import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { commonRequest, URL } from '@/Common/api';
import { HOME_SLOTS, MAX_FEATURED, readHomePicks } from '@/lib/homeCategories';

const field = 'mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900';
const card = 'rounded-xl border border-gray-200 bg-white p-5';
const catalog = params => axios.get(`${URL}/public/catalog`, { params }).then(({ data }) => data);

export default function HomepageManager() {
  const [picks, setPicks] = useState(null);
  const [categories, setCategories] = useState([]);
  const [chosen, setChosen] = useState([]); // product objects, in display order
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [results, setResults] = useState([]);

  useEffect(() => {
    commonRequest('GET', '/admin/setting/home_categories')
      .then(async setting => {
        if (setting?.status >= 400) throw new Error();
        const saved = readHomePicks(setting?.value);
        const data = await catalog({ limit: 1 });
        setCategories(data.categories || []);
        const list = saved.featuredProductIds.length ? (await catalog({ ids: saved.featuredProductIds.join(','), limit: MAX_FEATURED })).products : [];
        setChosen(saved.featuredProductIds.map(id => list.find(item => item._id === id)).filter(Boolean));
        setPicks(saved);
      })
      .catch(() => setFailed(true));
  }, []);

  // Products to choose from, narrowed by the search box and category.
  useEffect(() => {
    const timer = setTimeout(() => {
      catalog({ limit: 24, sort: 'name-asc', ...(search.trim() && { search: search.trim() }), ...(categoryFilter && { categoryId: categoryFilter }) })
        .then(data => setResults(data.products || [])).catch(() => setResults([]));
    }, 250);
    return () => clearTimeout(timer);
  }, [search, categoryFilter]);

  const chosenIds = useMemo(() => new Set(chosen.map(item => item._id)), [chosen]);
  const add = product => setChosen(current => (current.length >= MAX_FEATURED || current.some(item => item._id === product._id) ? current : [...current, product]));
  const remove = id => setChosen(current => current.filter(item => item._id !== id));
  const move = (index, step) => setChosen(current => {
    const next = [...current]; const target = index + step;
    if (target < 0 || target >= next.length) return current;
    [next[index], next[target]] = [next[target], next[index]];
    return next;
  });
  const setSlot = (index, categoryId) => setPicks(current => ({ ...current, slots: current.slots.map((slot, i) => (i === index ? { categoryId } : slot)) }));

  async function save() {
    setSaving(true);
    try {
      const value = { slots: picks.slots, featuredProductIds: chosen.map(item => item._id) };
      const response = await commonRequest('PUT', '/admin/setting/home_categories', { value });
      if (!response?.key) throw new Error();
      toast.success('Homepage saved. It can take a minute to appear.');
    } catch {
      toast.error('Could not save the homepage.');
    } finally { setSaving(false); }
  }

  if (failed) return <p className="p-6 text-red-600">Could not load the homepage settings. Reload the page to retry.</p>;
  if (!picks) return <p className="p-6" role="status">Loading homepage settings…</p>;

  return <div className="min-h-screen space-y-6 bg-gray-50 p-6">
    <header>
      <h1 className="text-3xl font-extrabold text-gray-900">Homepage</h1>
      <p className="mt-1 max-w-3xl text-sm text-gray-600">
        Control what the homepage shows. The three campaign banners (picture and title) are in <Link className="underline" to="/admin/banner">Banners</Link>.
        Everything else on the homepage is fixed design text.
      </p>
    </header>

    <section className={card}>
      <h2 className="text-lg font-bold text-gray-900">Collection cards</h2>
      <p className="mt-1 text-sm text-gray-500">The four cards under the hero. Leave a position on Automatic to use the usual category; the picture and text come from the category in Catalog → Categories.</p>
      <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {picks.slots.map((slot, index) => <label key={HOME_SLOTS[index].key} className="block text-sm font-semibold text-gray-700">
          Card {index + 1}
          <select className={field} value={slot.categoryId} onChange={event => setSlot(index, event.target.value)}>
            <option value="">Automatic ({HOME_SLOTS[index].fallbackName})</option>
            {categories.map(item => <option key={item._id} value={item._id} disabled={picks.slots.some((other, i) => i !== index && other.categoryId === item._id)}>{item.name}</option>)}
          </select>
        </label>)}
      </div>
    </section>

    <section className={card}>
      <h2 className="text-lg font-bold text-gray-900">Featured products ("Find your next pair")</h2>
      <p className="mt-1 max-w-3xl text-sm text-gray-500">
        Choose which product cards appear on the homepage and in what order (up to {MAX_FEATURED}). The category tabs above the cards are made from the products you choose.
        With nothing chosen, the homepage shows the newest products and every category tab lists that category's products.
      </p>
      <div className="mt-4 grid gap-6 lg:grid-cols-2">
        <div>
          <h3 className="text-sm font-semibold text-gray-900">Shown on the homepage ({chosen.length}/{MAX_FEATURED})</h3>
          {chosen.length === 0 ? <p className="mt-2 rounded-lg bg-gray-50 p-4 text-sm text-gray-500">Nothing chosen: the homepage picks the newest products automatically.</p>
            : <ol className="mt-2 space-y-2">
              {chosen.map((product, index) => <li key={product._id} className="flex items-center gap-3 rounded-lg border border-gray-200 p-2">
                <span className="w-5 text-center text-xs text-gray-400">{index + 1}</span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-gray-900">{product.name}<span className="block truncate text-xs font-normal text-gray-500">{product.category?.name}</span></span>
                <button type="button" className="rounded border px-2 py-1 text-xs disabled:opacity-30" disabled={index === 0} onClick={() => move(index, -1)} aria-label={`Move ${product.name} up`}>↑</button>
                <button type="button" className="rounded border px-2 py-1 text-xs disabled:opacity-30" disabled={index === chosen.length - 1} onClick={() => move(index, 1)} aria-label={`Move ${product.name} down`}>↓</button>
                <button type="button" className="rounded border border-red-200 px-2 py-1 text-xs text-red-600" onClick={() => remove(product._id)}>Remove</button>
              </li>)}
            </ol>}
        </div>
        <div>
          <h3 className="text-sm font-semibold text-gray-900">Add products</h3>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <input className={field} placeholder="Search products" value={search} onChange={event => setSearch(event.target.value)} />
            <select className={field} value={categoryFilter} onChange={event => setCategoryFilter(event.target.value)}>
              <option value="">All categories</option>
              {categories.map(item => <option key={item._id} value={item._id}>{item.name}</option>)}
            </select>
          </div>
          <ul className="mt-2 max-h-96 space-y-2 overflow-y-auto">
            {results.length === 0 && <li className="p-3 text-sm text-gray-500">No products found.</li>}
            {results.map(product => <li key={product._id} className="flex items-center gap-3 rounded-lg border border-gray-200 p-2">
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-gray-900">{product.name}<span className="block truncate text-xs font-normal text-gray-500">{product.category?.name}</span></span>
              <button type="button" className="rounded bg-black px-3 py-1 text-xs font-semibold text-white disabled:opacity-40" disabled={chosenIds.has(product._id) || chosen.length >= MAX_FEATURED} onClick={() => add(product)}>{chosenIds.has(product._id) ? 'Added' : 'Add'}</button>
            </li>)}
          </ul>
        </div>
      </div>
    </section>

    <button type="button" onClick={save} disabled={saving} className="sticky bottom-4 rounded-full bg-black px-8 py-3 text-sm font-semibold text-white shadow-lg disabled:opacity-60">
      {saving ? 'Saving…' : 'Save homepage'}
    </button>
  </div>;
}
