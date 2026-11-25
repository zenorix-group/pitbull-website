import React, { useEffect, useState } from "react";

export const SAFETY_BADGE_OPTIONS = ["S3", "S1P", "WRU", "SRC", "HRO", "ESD", "CI", "HI"];

const optionNames = { colour: ["colour", "color"], size: ["size", "sizes"] };

const splitOptionValues = (kind, value) => String(value || "")
  .split(kind === "colour" ? /[,\n.]/ : /[,\n]/)
  .map((item) => item.trim())
  .filter(Boolean);

const readOptionValues = (attributes, kind) => (Array.isArray(attributes) ? attributes : [])
  .filter((attribute) => optionNames[kind].includes(String(attribute?.name || "").trim().toLowerCase()))
  .flatMap((attribute) => splitOptionValues(kind, attribute?.value))
  .join(", ");

const updateOption = (attributes, kind, rawValue) => {
  const names = optionNames[kind];
  const retained = (Array.isArray(attributes) ? attributes : []).filter(
    (attribute) => !names.includes(String(attribute?.name || "").trim().toLowerCase())
  );
  const values = splitOptionValues(kind, rawValue);
  return [...retained, ...values.map((value) => ({
    name: kind === "colour" ? "Colour" : "Size",
    value,
    quantity: "",
    isHighlight: true,
    imageIndex: "1",
  }))];
};

const ProductStorefrontOptionsFields = ({ attributes, onAttributesChange, safetyBadges, onSafetyBadgesChange }) => {
  const [draftValues, setDraftValues] = useState({
    colour: readOptionValues(attributes, "colour"),
    size: readOptionValues(attributes, "size"),
  });

  useEffect(() => {
    setDraftValues({
      colour: readOptionValues(attributes, "colour"),
      size: readOptionValues(attributes, "size"),
    });
  }, [attributes]);

  const commitOption = (kind) => {
    onAttributesChange(updateOption(attributes, kind, draftValues[kind] || ""));
  };

  return (
  <div className="admin-div">
    <div className="flex flex-wrap items-center gap-2">
      <h3 className="font-bold">Storefront product options</h3>
      <span className="rounded-full bg-[#e4f5d7] px-2 py-0.5 text-xs font-semibold text-[#285e18]">Dynamic</span>
    </div>
    <p className="mb-4 mt-2 text-sm text-[#495347]">
      These values power the colour, size, and safety-badge controls in the product hero. Enter multiple sizes or colours separated by commas.
    </p>
    <div className="grid gap-4 md:grid-cols-2">
      {[["colour", "Colour options", "Navy / Graphite, Black"], ["size", "Size options", "38, 39, 40, 41, 42"]].map(([kind, label, placeholder]) => (
        <label key={kind} className="block">
          <span className="admin-label">{label}</span>
          <input
            className="admin-input"
            value={draftValues[kind]}
            placeholder={placeholder}
            onChange={(event) => setDraftValues((current) => ({ ...current, [kind]: event.target.value }))}
            onBlur={() => commitOption(kind)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                commitOption(kind);
                event.currentTarget.blur();
              }
            }}
          />
        </label>
      ))}
    </div>
    <div className="mt-4">
      <span className="admin-label">Safety badges</span>
      <div className="flex flex-wrap gap-2">
        {SAFETY_BADGE_OPTIONS.map((badge) => {
          const checked = (safetyBadges || []).includes(badge);
          return <label key={badge} className={`cursor-pointer rounded-md border px-3 py-2 text-sm font-semibold ${checked ? "border-[#72c43b] bg-[#e4f5d7] text-[#285e18]" : "border-[#d9ded7] bg-white text-[#495347]"}`}>
            <input type="checkbox" className="mr-2" checked={checked} onChange={() => onSafetyBadgesChange(checked ? safetyBadges.filter((item) => item !== badge) : [...(safetyBadges || []), badge])} />
            {badge}
          </label>;
        })}
      </div>
    </div>
  </div>
  );
};

export default ProductStorefrontOptionsFields;
