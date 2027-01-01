import axios from "axios";

// A server that is still starting can miss the first request, so product
// requests are tried again before the "temporarily unavailable" notice shows.
const DELAYS = [1000, 3000];
const TEMPORARY = [500, 502, 503, 504];

export function retryCatalogRequests() {
  axios.interceptors.response.use(undefined, async (error) => {
    const config = error?.config;
    const attempt = config?.catalogAttempt || 0;
    const status = error?.response?.status;
    if (
      !config || axios.isCancel(error) || attempt >= DELAYS.length ||
      config.method !== "get" || !String(config.url).includes("/public/catalog") ||
      (status && !TEMPORARY.includes(status))
    ) {
      return Promise.reject(error);
    }
    await new Promise((resolve) => setTimeout(resolve, DELAYS[attempt]));
    return axios({ ...config, catalogAttempt: attempt + 1 });
  });
}
