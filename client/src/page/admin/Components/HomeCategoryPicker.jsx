import { useEffect, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { commonRequest, URL } from '@/Common/api';
import { HOME_SLOTS, PRODUCTS_PER_SECTION, readHomePicks } from '@/lib/homeCategories';

const select = 'mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900';

// Products customers can see, optionally from one category.
const loadProducts = categoryId => axios
  .get(`${URL}/public/catalog`, { params: { limit: 48, sort: 'name-asc', ...(categoryId && { categoryId }) } })
  .then(({ data }) => data);

function ProductSelects({ products, value, onChange }) {
  return <div className="mt-2 space-y-2">
    {Array.from({ length: PRODUCTS_PER_SECTION }, (_, i) => (
      <label key={i} className="block text-xs text-gray-500">
        Product card {i + 1}
        <select className={select} value={value[i] || ''} onChange={event => {
          const next = Array.from({ length: PRODUCTS_PER_SECTION }, (_, n) => (n === i ? event.target.value : value[n] || ''));
          onChange(next.filter(Boolean));
        }}>
          <option value="">Not chosen</option>
          {value[i] && !products.some(item => item._id === value[i]) && <option value={value[i]}>Chosen product (not on sale now)</option>}
          {products.map(item => <option key={item._id} value={item._id} disabled={item._id !== value[i] && value.includes(item._id)}>{item.name}</option>)}
        </select>
      </label>
    ))}
  </div>;
}

export default function HomeCategoryPicker() {
  const [picks, setPicks] = useState(null);
  const [catalog, setCatalog] = useState({ categories: [], all: [], byCategory: {} });
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([commonRequest('GET', '/admin/setting/home_categories'), loadProducts()])
      .then(([setting, data]) => {
        if (setting?.status >= 400) throw new Error();
        setCatalog(current => ({ ...current, categories: data.categories, all: data.products }));
        setPicks(readHomePicks(setting?.value));
      })
      .catch(() => setFailed(true));
  }, []);

  // Load each chosen category's products once.
  const chosen = picks?.slots.map(slot => slot.categoryId).filter(Boolean).join(',') || '';
  useEffect(() => {
    chosen.split(',').filter(id => id && !catalog.byCategory[id]).forEach(id => {
      loadProducts(id)
        .then(data => setCatalog(current => ({ ...current, byCategory: { ...current.byCategory, [id]: data.products } })))
        .catch(() => toast.error('Could not load the products of a category.'));
    });
  }, [chosen]); // eslint-disable-line react-hooks/exhaustive-deps

  const setSlot = (index, change) => setPicks(current => ({
    ...current, slots: current.slots.map((slot, i) => (i === index ? { ...slot, ...change } : slot)),
  }));

  async function save() {
    setSaving(true);
    try {
      const response = await commonRequest('PUT', '/admin/setting/home_categories', { value: picks });
      if (!response?.key) throw new Error();
      toast.success('Homepage categories saved. It can take a minute to appear.');
    } catch {
      toast.error('Could not save the homepage categories.');
    } finally {
      setSaving(false);
    }
  }

  if (failed) return <p className="mb-5 rounded-lg bg-white p-5 text-red-600">Could not load the homepage category choices. Reload the page to retry.</p>;
  if (!picks) return <p className="mb-5 rounded-lg bg-white p-5" role="status">Loading homepage categories…</p>;

  return <section className="mb-5 rounded-lg bg-white p-5 shadow-md" aria-labelledby="home-picker-title">
    <h2 id="home-picker-title" className="text-lg font-semibold text-gray-900">Homepage categories</h2>
    <p className="mt-1 max-w-3xl text-sm text-gray-500">
      Choose the four categories shown in the homepage category cards and in the product sections below them, in this order.
      Product cards are optional: with none chosen, the newest four products of the category are shown.
    </p>
    <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {picks.slots.map((slot, index) => (
        <fieldset key={HOME_SLOTS[index].key} className="min-w-0 rounded-lg border border-gray-200 p-3">
          <label className="block text-sm font-semibold text-gray-900">
            Category {index + 1}
            <select className={select} value={slot.categoryId} onChange={event => setSlot(index, { categoryId: event.target.value, productIds: [] })}>
              <option value="">Automatic ({HOME_SLOTS[index].fallbackName})</option>
              {catalog.categories.map(item => (
                <option key={item._id} value={item._id} disabled={picks.slots.some((other, i) => i !== index && other.categoryId === item._id)}>{item.name}</option>
              ))}
            </select>
          </label>
          {slot.categoryId
            ? <ProductSelects products={catalog.byCategory[slot.categoryId] || []} value={slot.productIds} onChange={productIds => setSlot(index, { productIds })} />
            : <p className="mt-2 text-xs text-gray-500">Choose a category to pick its product cards.</p>}
        </fieldset>
      ))}
    </div>
    <fieldset className="mt-4 min-w-0 rounded-lg border border-gray-200 p-3">
      <legend className="px-1 text-sm font-semibold text-gray-900">"The full range" section: four products</legend>
      <div className="max-w-md"><ProductSelects products={catalog.all} value={picks.rangeProductIds} onChange={rangeProductIds => setPicks(current => ({ ...current, rangeProductIds }))} /></div>
    </fieldset>
    <button type="button" onClick={save} disabled={saving} className="mt-4 rounded-full bg-black px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
      {saving ? 'Saving…' : 'Save homepage choices'}
    </button>
  </section>;
}
