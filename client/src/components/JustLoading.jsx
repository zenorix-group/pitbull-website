import React from "react";
import pitbullIcon from "@/assets/pitbull-icon.png";
import "./just-loading.css";

// Loading indicator: the PITBULL "pb" mark, faded, breathing gently with a light sweep across it.
const JustLoading = ({ size = 10 }) => {
  const sizeInPx = size * 8;
  return (
    <div className="pb-loader" role="status" aria-label="Loading" style={{ "--pb-loader-size": `${sizeInPx}px`, "--pb-loader-mask": `url(${pitbullIcon})` }}>
      <span className="pb-loader-mark" aria-hidden="true">
        <img src={pitbullIcon} alt="" draggable="false" />
      </span>
    </div>
  );
};

export default JustLoading;
