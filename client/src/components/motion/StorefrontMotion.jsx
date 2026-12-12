import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { animate, inView, motion, MotionConfig } from "framer-motion";

export const EASE = [0.22, 0.8, 0.36, 1];
const isStorefront = pathname => !/^\/(admin|manager)(\/|$)/.test(pathname);
const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Respect the visitor's OS "reduce motion" setting for every framer-motion component. */
export function MotionProvider({ children }) {
  return <MotionConfig reducedMotion="user" transition={{ duration: 0.6, ease: EASE }}>{children}</MotionConfig>;
}

/**
 * Fades each storefront page in on navigation. Opacity only, so fixed-position
 * elements inside pages (WhatsApp button, dialogs) keep working.
 */
export function RouteTransition({ children }) {
  const { pathname } = useLocation();
  if (!isStorefront(pathname)) return children;
  // Product and shop addresses change without a new page (readable names, category filter).
  const view = /^\/(product|collections)\//.test(pathname) ? pathname.split("/")[1] : pathname.slice(1);
  return <motion.div key={view} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.45, ease: EASE }}>
    {children}
  </motion.div>;
}

// Page sections that slide up as they scroll into view.
const SECTION_SELECTOR = [
  "main > section", "main > article", "main > .pitbull-discovery > section",
].join(",");
// Cards that appear one after another inside their grid.
const CARD_SELECTOR = [
  ".ph-category-grid > *", ".ph-ranges > *", ".ph-product-grid > *", ".ph-reviews > *",
  ".ps-grid > *", ".pitbull-discovery-products > *", ".pd-benefits > *",
].join(",");
// Above-the-fold heroes animate on their own (or not at all) instead of fading from blank.
const SKIP_SELECTOR = ".ph-hero, .pb-about-hero, .ps-hero, .pd-main, [data-no-reveal]";

/**
 * Site-wide scroll reveal built on framer-motion's `inView` + `animate`.
 * Watches the page for new content (products load after the API responds) so
 * late cards animate too.
 */
export function ScrollReveal() {
  const { pathname } = useLocation();

  useEffect(() => {
    if (!isStorefront(pathname) || prefersReducedMotion() || typeof IntersectionObserver === "undefined") return;
    const seen = new WeakSet();
    const stops = [];

    const register = (element, { y, delay }) => {
      if (seen.has(element) || element.closest(SKIP_SELECTOR)) return;
      seen.add(element);
      element.style.opacity = "0";
      element.style.transform = `translateY(${y}px)`;
      stops.push(inView(element, () => {
        animate(element, { opacity: 1, transform: "translateY(0px)" }, { duration: 0.7, ease: EASE, delay })
          // Clear inline styles so the element behaves exactly as before once visible.
          // framer commits its final values as the animation settles, so clear one frame later.
          .then(() => requestAnimationFrame(() => { element.style.opacity = ""; element.style.transform = ""; }));
      }, { amount: 0.12, margin: "0px 0px -8% 0px" }));
    };

    const scan = () => {
      document.querySelectorAll(SECTION_SELECTOR).forEach(element => {
        // Sections that contain card grids reveal their cards individually instead.
        if (element.querySelector(CARD_SELECTOR)) return;
        register(element, { y: 36, delay: 0 });
      });
      document.querySelectorAll(CARD_SELECTOR).forEach(element => {
        const index = Array.prototype.indexOf.call(element.parentElement.children, element);
        register(element, { y: 28, delay: (index % 4) * 0.08 });
      });
      // Headings of grid sections still get a reveal of their own.
      document.querySelectorAll(".ph-heading, .ps-tabs, .ps-toolbar").forEach(element => register(element, { y: 24, delay: 0 }));
    };

    scan();
    let frame = 0;
    const observer = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(scan);
    });
    // Observe the body: lazy-loaded pages may not have rendered <main> yet.
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      stops.forEach(stop => stop());
    };
  }, [pathname]);

  return null;
}
