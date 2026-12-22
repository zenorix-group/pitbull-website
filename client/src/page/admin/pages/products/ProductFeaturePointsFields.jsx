import React from "react";

export const emptyFeaturePoints = () => Array.from({ length: 4 }, () => ({ title: "", value: "" }));

export default function ProductFeaturePointsFields({ value, onChange }) {
  const points = [...(Array.isArray(value) ? value : []), ...emptyFeaturePoints()].slice(0, 4);

  const updatePoint = (index, field, nextValue) => {
    const next = points.map((point, pointIndex) => (
      pointIndex === index ? { ...point, [field]: nextValue } : point
    ));
    onChange(next);
  };

  return (
    <div className="admin-div">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-bold">Key highlights</h3>
        <span className="rounded-full bg-[#e4f5d7] px-2 py-0.5 text-xs font-semibold text-[#285e18]">Top strip</span>
      </div>
      <p className="mb-4 mt-2 text-sm text-[#495347]">
        Up to four short highlights shown in the strip under the product photo, e.g. “Toe cap — 200 J composite”.
      </p>
      <div className="grid gap-4">
        {points.map((point, index) => (
          <div key={index} className="grid gap-3 md:grid-cols-[180px_1fr]">
            <label className="block">
              <span className="admin-label">Point {String(index + 1).padStart(2, "0")} label</span>
              <input
                className="admin-input"
                value={point?.title || ""}
                placeholder={index === 0 ? "Protection" : index === 1 ? "Midsole" : index === 2 ? "Antistatic" : "Weight"}
                maxLength={40}
                onChange={(event) => updatePoint(index, "title", event.target.value)}
              />
            </label>
            <label className="block">
              <span className="admin-label">Point {String(index + 1).padStart(2, "0")} detail</span>
              <input
                className="admin-input"
                value={point?.value || ""}
                placeholder="Composite toe cap + penetration barrier"
                maxLength={160}
                onChange={(event) => updatePoint(index, "value", event.target.value)}
              />
            </label>
          </div>
        ))}
      </div>
    </div>
  );
}
