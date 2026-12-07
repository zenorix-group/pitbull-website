import React from "react";
import { getImageUrl } from "@/Common/functions";
import { URL as API_URL } from "@common/api";
import { imageSizeGuide } from "@/lib/imageSizeGuide";

const TECHNICAL_OVERVIEW_FIELDS = [
  ["safetyStandard", "Safety standard", "EN ISO 20345:2022"],
  ["toeProtection", "Toe protection", "Composite toe cap — 200 J"],
  ["midsole", "Midsole", "Kevlar® layer — ≥1100 N"],
  ["construction", "Construction", "100% non-metallic"],
  ["outsole", "Outsole", "PU + nitrile sole"],
  ["referenceWeight", "Reference weight", "470 g"],
  ["sizeRange", "Size range", "EU 38–46"],
];

const ProductTechnicalOverviewFields = ({ value, onChange, imageFile, onImageChange }) => {
  const overview = value || {};
  const previewUrl = imageFile
    ? window.URL.createObjectURL(imageFile)
    : getImageUrl(overview.technicalImageURL, API_URL);
  return (
    <div className="admin-div">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-bold">Product technical overview</h3>
        <span className="rounded-full bg-[#e4f5d7] px-2 py-0.5 text-xs font-semibold text-[#285e18]">Dynamic answers</span>
      </div>
      <p className="mb-4 mt-2 text-sm text-[#495347]">
        These fixed titles appear below the product image. Enter only the product-specific answers.
        Safety badge codes are selected in Storefront product options.
      </p>
      <div className="mb-5 rounded-xl border border-dashed border-[#52613c] bg-[#0b1009] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="admin-label">Technical overview image</p>
            <p className="mt-1 text-xs text-[#8d9789]">Optional image shown in the technical specification card.</p>
            <p className="mt-1 max-w-xl text-xs font-semibold text-[#c4c6aa]">{imageSizeGuide.technical}</p>
          </div>
          <label className="inline-flex cursor-pointer items-center rounded-full bg-[#a3ff12] px-4 py-2 text-xs font-bold uppercase tracking-wide text-[#10140b]">
            {previewUrl ? "Replace image" : "Add image"}
            <input type="file" accept="image/*" className="hidden" onChange={(event) => onImageChange?.(event.target.files?.[0] || null)} />
          </label>
        </div>
        {previewUrl && (
          <div className="mt-4 flex items-center gap-4">
            <div className="h-28 w-40 overflow-hidden rounded-lg bg-white">
              <img src={previewUrl} alt="Technical overview preview" className="h-full w-full object-contain" />
            </div>
            <button type="button" className="text-xs font-semibold uppercase tracking-wide text-[#c4c6aa] underline" onClick={() => onImageChange?.(null)}>
              Remove image
            </button>
          </div>
        )}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {TECHNICAL_OVERVIEW_FIELDS.map(([key, label, placeholder]) => (
          <label key={key} className="block">
            <span className="admin-label">{label}</span>
            <input className="admin-input" value={overview[key] || ""} placeholder={placeholder} onChange={(event) => onChange({ ...overview, [key]: event.target.value })} />
          </label>
        ))}
      </div>
    </div>
  );
};

export const emptyTechnicalOverview = () => Object.fromEntries([...TECHNICAL_OVERVIEW_FIELDS, ["technicalImageURL"]].map(([key]) => [key, ""]));
export default ProductTechnicalOverviewFields;
