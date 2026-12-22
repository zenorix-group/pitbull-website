import React from "react";

const TECHNICAL_OVERVIEW_FIELDS = [
  ["safetyStandard", "Safety standard", "EN ISO 20345:2022"],
  ["toeProtection", "Toe protection", "Composite toe cap — 200 J"],
  ["midsole", "Midsole", "Kevlar® layer — ≥1100 N"],
  ["construction", "Construction", "100% non-metallic"],
  ["outsole", "Outsole", "PU + nitrile sole"],
  ["referenceWeight", "Reference weight", "470 g"],
  ["sizeRange", "Size range", "EU 38–46"],
];

const ProductTechnicalOverviewFields = ({ value, onChange }) => {
  const overview = value || {};
  return (
    <div className="admin-div">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-bold">Technical specifications</h3>
        <span className="rounded-full bg-[#e4f5d7] px-2 py-0.5 text-xs font-semibold text-[#285e18]">Shown in the specs table</span>
      </div>
      <p className="mb-4 mt-2 text-sm text-[#495347]">
        Each answer becomes a row in “Technical specifications” on the product page (size range appears under “Size &amp; fit”). Leave blank any row that does not apply. Safety badge codes are chosen under Colours, sizes &amp; markings.
      </p>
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
