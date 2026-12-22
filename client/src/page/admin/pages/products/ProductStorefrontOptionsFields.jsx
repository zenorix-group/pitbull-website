import React, { useEffect, useState } from "react";
import { COLOUR_PRESETS, normaliseHex, presetHex } from "../../../../lib/colours";

// One swatch per distinct colour (gray/grey share a hex), named the way customers see it.
const PALETTE = Object.entries(COLOUR_PRESETS)
  .filter(([name]) => name !== "gray")
  .map(([name, hex]) => ({ name: name[0].toUpperCase() + name.slice(1), hex }));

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

const isOptionOf = (kind, attribute) => optionNames[kind].includes(String(attribute?.name || "").trim().toLowerCase());

const updateOption = (attributes, kind, rawValue) => {
  const retained = (Array.isArray(attributes) ? attributes : []).filter((attribute) => !isOptionOf(kind, attribute));
  const values = splitOptionValues(kind, rawValue);
  return [...retained, ...values.map((value) => ({
    name: kind === "colour" ? "Colour" : "Size",
    value,
    quantity: "",
    isHighlight: true,
    imageIndex: "1",
  }))];
};

// One row per colour: its name and the swatch customers see.
const readColourRows = (attributes) => (Array.isArray(attributes) ? attributes : [])
  .filter((attribute) => isOptionOf("colour", attribute))
  .flatMap((attribute) => {
    const names = splitOptionValues("colour", attribute?.value);
    return names.map((name) => ({
      name,
      hex: normaliseHex(names.length === 1 ? attribute?.hex : "") || normaliseHex(name) || presetHex(name),
    }));
  });

const colourKey = (rows) => JSON.stringify(rows.filter((row) => row.name.trim()).map((row) => [row.name.trim(), row.hex]));

const ProductStorefrontOptionsFields = ({ attributes, onAttributesChange, safetyBadges, onSafetyBadgesChange }) => {
  const [draftValues, setDraftValues] = useState({ size: readOptionValues(attributes, "size") });
  const [colourRows, setColourRows] = useState(() => readColourRows(attributes));

  useEffect(() => {
    setDraftValues({ size: readOptionValues(attributes, "size") });
    // Keep unfinished rows (a blank name) while the admin is still typing.
    setColourRows((current) => (colourKey(current) === colourKey(readColourRows(attributes)) ? current : readColourRows(attributes)));
  }, [attributes]);

  const commitOption = (kind) => {
    onAttributesChange(updateOption(attributes, kind, draftValues[kind] || ""));
  };

  const commitColours = (rows) => {
    const list = Array.isArray(attributes) ? attributes : [];
    const retained = list.filter((attribute) => !isOptionOf("colour", attribute));
    const saved = list.filter((attribute) => isOptionOf("colour", attribute));
    const seen = new Set();
    const colours = rows
      .map((row) => ({ name: row.name.trim(), hex: normaliseHex(row.hex) }))
      .filter((row) => row.name && !seen.has(row.name.toLowerCase()) && seen.add(row.name.toLowerCase()))
      .map(({ name, hex }) => ({
        ...(saved.find((attribute) => attribute.value === name) || { quantity: "", isHighlight: true, imageIndex: "1" }),
        name: "Colour",
        value: name,
        hex,
      }));
    onAttributesChange([...retained, ...colours]);
  };

  const changeColour = (index, patch, commit = true) => {
    const rows = colourRows.map((row, i) => (i === index ? { ...row, ...patch } : row));
    setColourRows(rows);
    if (commit) commitColours(rows);
  };

  const togglePaletteColour = (name, hex) => {
    const existing = colourRows.findIndex((row) => row.name.trim().toLowerCase() === name.toLowerCase());
    const rows = existing >= 0 ? colourRows.filter((_, i) => i !== existing) : [...colourRows.filter((row) => row.name.trim()), { name, hex }];
    setColourRows(rows);
    commitColours(rows);
  };

  const removeColour = (index) => {
    const rows = colourRows.filter((_, i) => i !== index);
    setColourRows(rows);
    commitColours(rows);
  };

  return (
  <div className="admin-div">
    <div className="flex flex-wrap items-center gap-2">
      <h3 className="font-bold">Colours, sizes & markings</h3>
      <span className="rounded-full bg-[#e4f5d7] px-2 py-0.5 text-xs font-semibold text-[#285e18]">Dynamic</span>
    </div>
    <p className="mb-4 mt-2 text-sm text-[#495347]">
      Choose colours from the palette, list the sizes, and tick the safety markings shown on the product page.
    </p>
    <div className="mb-4">
      <span className="admin-label">Colours</span>
      <p className="mb-2 text-xs text-[#495347]">Tap a colour to add or remove it. These appear as round swatches on the product page.</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Colour palette">
        {PALETTE.map(({ name, hex }) => {
          const selected = colourRows.some((row) => row.name.trim().toLowerCase() === name.toLowerCase());
          return (
            <button
              key={name}
              type="button"
              title={name}
              aria-label={name}
              aria-pressed={selected}
              onClick={() => togglePaletteColour(name, hex)}
              className={"h-10 w-10 rounded-full border transition " + (selected ? "ring-2 ring-[#72c43b] ring-offset-2 ring-offset-white border-[#1d2a17]" : "border-[#c9d0c6] hover:scale-105")}
              style={{ background: hex, borderRadius: "50%" }}
              data-testid="palette-swatch"
            >
              {selected && <span className="text-xs font-bold" style={{ color: hex === "#f5f5f5" || hex === "#b8bcc0" || hex === "#d8c8a0" || hex === "#9cff00" || hex === "#eab308" ? "#111" : "#fff" }}>✓</span>}
            </button>
          );
        })}
      </div>
      {colourRows.length > 0 && (
        <div className="mt-3 grid gap-2">
          <span className="text-xs font-semibold text-[#495347]">Selected colours</span>
          {colourRows.map((row, index) => (
            <div key={index} className="flex flex-wrap items-center gap-2" data-testid="colour-row">
              <span className="inline-block h-8 w-8 shrink-0 rounded-full border border-[#c9d0c6]" style={{ background: normaliseHex(row.hex) || "#5d655c" }} />
              <input
                className="admin-input"
                style={{ flex: "1 1 160px" }}
                aria-label="Colour name"
                placeholder="Colour name, e.g. Graphite"
                value={row.name}
                onChange={(event) => changeColour(index, { name: event.target.value }, false)}
                onBlur={(event) => {
                  const name = event.target.value;
                  changeColour(index, !row.hex && presetHex(name) ? { hex: presetHex(name) } : {});
                }}
                onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); } }}
              />
              <input
                type="color"
                aria-label={`Swatch colour for ${row.name || "new colour"}`}
                className="h-9 w-12 cursor-pointer rounded border border-[#d9ded7] bg-transparent p-0.5"
                value={normaliseHex(row.hex) || "#5d655c"}
                onChange={(event) => changeColour(index, { hex: event.target.value })}
              />
              <button type="button" className="rounded-md border border-[#d9ded7] px-3 py-2 text-sm font-semibold" onClick={() => removeColour(index)} aria-label={`Remove ${row.name || "colour"}`}>Remove</button>
            </div>
          ))}
        </div>
      )}
      <button type="button" className="mt-3 rounded-md border border-[#72c43b] bg-[#e4f5d7] px-3 py-2 text-sm font-semibold text-[#285e18]" onClick={() => setColourRows((current) => [...current, { name: "", hex: "#5d655c" }])}>+ Custom colour</button>
    </div>
    <div className="grid gap-4 md:grid-cols-2">
      {[["size", "Size options", "38, 39, 40, 41, 42"]].map(([kind, label, placeholder]) => (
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
