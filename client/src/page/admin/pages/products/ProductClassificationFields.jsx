import React from "react";
import { APPLICATION_OPTIONS, INDUSTRY_OPTIONS } from "../../../../constants/productFilters";

function toggleValue(values, value) {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
}

function OptionGroup({ title, options, values, onChange }) {
  return (
    <fieldset className="mt-4">
      <legend className="admin-label">{title}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const checked = values.includes(option);
          return (
            <label key={option} className={`cursor-pointer rounded-md border px-3 py-2 text-sm font-semibold ${checked ? "border-[#72c43b] bg-[#e4f5d7] text-[#285e18]" : "border-[#d9ded7] bg-white text-[#495347]"}`}>
              <input type="checkbox" className="mr-2" checked={checked} onChange={() => onChange(toggleValue(values, option))} />
              {option}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export default function ProductClassificationFields({ application = [], industries = [], onApplicationChange, onIndustriesChange }) {
  return (
    <div className="admin-div">
      <h3 className="font-bold">Product classification</h3>
      <p className="mb-2 mt-2 text-sm text-[#495347]">Choose the application and industries where this product is intended to be used.</p>
      <OptionGroup title="Application" options={APPLICATION_OPTIONS} values={application} onChange={onApplicationChange} />
      <OptionGroup title="Industries" options={INDUSTRY_OPTIONS} values={industries} onChange={onIndustriesChange} />
    </div>
  );
}
