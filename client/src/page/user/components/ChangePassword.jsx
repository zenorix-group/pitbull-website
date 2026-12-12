import React, { useState } from "react";
import { Formik, Form, Field, ErrorMessage } from "formik";
import * as Yup from "yup";
import toast from "react-hot-toast";
import { X } from "lucide-react";
import { commonRequest } from "../../../Common/api";
import { appJson } from "../../../Common/configurations";

const schema = Yup.object({
  currentPassword: Yup.string().required("Enter your current password."),
  password: Yup.string()
    .min(8, "Use at least 8 characters.")
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z0-9]).+$/, "Include uppercase and lowercase letters, a number and a symbol.")
    .required("Enter a new password."),
  passwordAgain: Yup.string().required("Repeat the new password.").oneOf([Yup.ref("password")], "Passwords must match."),
});

const fields = [
  ["currentPassword", "Current password", "current-password"],
  ["password", "New password", "new-password"],
  ["passwordAgain", "Confirm new password", "new-password"],
];

export default function ChangePassword({ closeToggle }) {
  const [error, setError] = useState("");

  const submit = async (values) => {
    setError("");
    const data = await commonRequest("POST", "/user/change-password", values, appJson);
    if (data?.success) {
      toast.success("Password updated");
      closeToggle();
    } else {
      setError(data?.response?.data?.error || "Could not change your password. Please try again.");
    }
  };

  return (
    <div className="profile-password-form">
      <div className="profile-panel-heading">
        <h2>Change password</h2>
        <button type="button" onClick={closeToggle} aria-label="Close"><X size={20} /></button>
      </div>
      <Formik initialValues={{ currentPassword: "", password: "", passwordAgain: "" }} validationSchema={schema} onSubmit={submit}>
        {({ isSubmitting }) => (
          <Form noValidate>
            {fields.map(([name, label, autoComplete]) => (
              <label key={name}>{label}
                <Field type="password" name={name} autoComplete={autoComplete} />
                <ErrorMessage name={name} component="em" />
              </label>
            ))}
            {error && <p role="alert">{error}</p>}
            <button className="profile-lime-button" type="submit" disabled={isSubmitting}>{isSubmitting ? "Saving…" : "Update password"}</button>
          </Form>
        )}
      </Formik>
    </div>
  );
}
