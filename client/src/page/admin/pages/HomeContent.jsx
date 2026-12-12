import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { commonRequest } from '@/Common/api';
import { HOME_SECTIONS, HOME_DEFAULTS, mergeHomeContent } from '@/lib/homeContent';

const input = 'mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900';

export default function HomeContent() {
  const [values, setValues] = useState(HOME_DEFAULTS);
  const [status, setStatus] = useState('loading');
  const [saving, setSaving] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setStatus('loading');
    commonRequest('GET', '/admin/setting/home_content')
      .then(response => {
        if (!active) return;
        if (response?.status >= 400) return setStatus('error');
        setValues(mergeHomeContent(response?.value));
        setStatus('ready');
      })
      .catch(() => { if (active) setStatus('error'); });
    return () => { active = false; };
  }, [attempt]);

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    try {
      // Only changed text is stored, so untouched fields keep following the built-in wording.
      const value = Object.fromEntries(Object.entries(values).filter(([key, text]) => text.trim() && text !== HOME_DEFAULTS[key]));
      const response = await commonRequest('PUT', '/admin/setting/home_content', { value });
      if (!response?.key) throw new Error();
      toast.success('Homepage text saved. It can take a minute to appear.');
    } catch {
      toast.error('Could not save the homepage text.');
    } finally {
      setSaving(false);
    }
  }

  if (status !== 'ready') {
    return <div className="min-h-screen bg-gray-50 p-6" role="status">
      {status === 'loading' ? 'Loading homepage text…' : <>Could not load the homepage text. <button type="button" className="underline" onClick={() => setAttempt(n => n + 1)}>Retry</button></>}
    </div>;
  }

  return <form onSubmit={save} className="min-h-screen space-y-6 bg-gray-50 p-6">
    <header>
      <h1 className="text-3xl font-extrabold text-gray-900">Homepage text</h1>
      <p className="mt-1 max-w-3xl text-sm text-gray-600">
        Sections are listed in the order they appear on the homepage. Press Enter for a new line, and put *stars* around words to make them green.
        Clear a field to bring back the original wording. Grey text under a field shows the original.
      </p>
    </header>
    {HOME_SECTIONS.map(section => <section key={section.id} className="rounded-xl border border-gray-200 bg-white p-5">
      <h2 className="text-lg font-bold text-gray-900">{section.title}</h2>
      <p className="mt-1 text-sm text-gray-500">{section.note}</p>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {section.fields.map(({ key, label, multiline }) => {
          const Control = multiline ? 'textarea' : 'input';
          return <label key={key} className="block text-sm font-semibold text-gray-700">
            {label}
            <Control className={input} value={values[key]} placeholder={HOME_DEFAULTS[key]} maxLength={multiline ? 600 : 120}
              {...(multiline && { rows: 3 })} onChange={event => setValues(current => ({ ...current, [key]: event.target.value }))} />
            {values[key] !== HOME_DEFAULTS[key] && <span className="mt-1 block whitespace-pre-line text-xs font-normal text-gray-400">Original: {HOME_DEFAULTS[key]}</span>}
          </label>;
        })}
      </div>
    </section>)}
    <button type="submit" disabled={saving} className="sticky bottom-4 rounded-full bg-black px-8 py-3 text-sm font-semibold text-white shadow-lg disabled:opacity-60">
      {saving ? 'Saving…' : 'Save homepage text'}
    </button>
  </form>;
}
