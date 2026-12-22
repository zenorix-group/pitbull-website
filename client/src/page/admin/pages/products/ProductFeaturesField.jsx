import React from "react";

// One feature per line; saved as a list shown in "All safety & construction features".
export default function ProductFeaturesField({ value, onChange }) {
  const list = Array.isArray(value) ? value : [];
  return (
    <div className="admin-div">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-bold">Safety &amp; construction features</h3>
        <span className="rounded-full bg-[#e4f5d7] px-2 py-0.5 text-xs font-semibold text-[#285e18]">{list.filter(Boolean).length} features</span>
      </div>
      <p className="mb-3 mt-2 text-sm text-[#495347]">Type one feature per line. They appear as a bullet list on the product page.</p>
      <textarea
        className="admin-input h-40"
        aria-label="Features, one per line"
        placeholder={"Composite toe cap, 200 J\nKevlar penetration-resistant midsole\nAntistatic (ESD) footbed"}
        defaultValue={list.join("\n")}
        key={list.length === 0 ? "empty" : "filled"}
        onChange={(event) => onChange(event.target.value.split("\n").map((line) => line.trim()).filter(Boolean))}
      />
    </div>
  );
}
