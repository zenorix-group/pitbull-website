import { useSelector } from "react-redux";

// localStorage only holds the literal "authenticated" hint; the real session is an httpOnly cookie.
export function hasSessionFlag() {
  try {
    return Boolean(localStorage.getItem("token"));
  } catch {
    return false;
  }
}

// True while a returning visitor's session is still being restored on page load.
export function useSessionPending() {
  const { user, sessionChecked } = useSelector((state) => state.user);
  return !user && !sessionChecked && hasSessionFlag();
}
