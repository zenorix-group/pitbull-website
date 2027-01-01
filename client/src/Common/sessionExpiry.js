import axios from "axios";
import toast from "react-hot-toast";
import { apiInstance } from "./api";

// Messages the server sends when the session cookie is missing or no longer valid.
const SESSION_ENDED = /^(Authentication (required|failed)|Invalid authentication token|Your session has expired)/;

// A page left open still looks signed in after the session ends. The first
// rejected request signs the page out so the sign-in form is shown again.
export function watchSessionExpiry(store) {
  const check = (error) => {
    const { status, data } = error?.response || {};
    if (status === 401 && SESSION_ENDED.test(data?.error || "") && store.getState().user.user) {
      localStorage.removeItem("token");
      store.dispatch({ type: "user/clearUserState" });
      toast.error("Your session has expired. Please sign in again.", { id: "session-expired" });
    }
    return Promise.reject(error);
  };
  axios.interceptors.response.use(undefined, check);
  apiInstance.interceptors.response.use(undefined, check);
}
