import { useEffect, useState } from 'react';
import axios from 'axios';
import { URL } from '@/Common/api';
import { HOME_DEFAULTS, mergeHomeContent } from '@/lib/homeContent';

export default function useHomeContent() {
  const [content, setContent] = useState(HOME_DEFAULTS);
  useEffect(() => {
    const controller = new AbortController();
    axios.get(`${URL}/public/setting/home_content`, { signal: controller.signal, timeout: 6000 })
      .then(({ data }) => setContent(mergeHomeContent(data)))
      .catch(() => {}); // The default text stays on screen.
    return () => controller.abort();
  }, []);
  return content;
}
