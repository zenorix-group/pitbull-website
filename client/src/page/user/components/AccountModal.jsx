import React from "react";
import Modal from "../../../components/Modal";

// The shared modal and forms are light; this reskins them for the dark account pages.
export default function AccountModal({ children }) {
  return <div className="account-modal"><Modal tab={children} /></div>;
}
