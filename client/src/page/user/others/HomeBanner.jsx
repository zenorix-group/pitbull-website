import React from "react";
import { URL } from "@/Common/api";

export default function HomeBanner({ banner }) {
  const images = [...new Set(banner?.images || [])].filter(Boolean);
  if (!images.length) return null;

  const label = banner.title?.trim() || "PITBULL promotions";
  return (
    <section className="ph-promotion-banner" aria-label={label}>
      <div
        className="ph-promotion-images"
        tabIndex={images.length > 1 ? 0 : undefined}
        aria-label={images.length > 1 ? "Scroll to browse promotions" : undefined}
      >
        {images.map((image, index) => (
          <img
            key={image}
            src={/^https?:\/\//i.test(image) ? image : `${URL}/img/${encodeURIComponent(image)}`}
            alt={images.length > 1 ? `${label} ${index + 1}` : label}
            loading="lazy"
            decoding="async"
          />
        ))}
      </div>
    </section>
  );
}
