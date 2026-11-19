import React, { useState } from "react";
import {
  AiOutlineLock,
  AiOutlineUser,
  AiOutlineMail,
  AiOutlinePhone,
  AiOutlineClose,
} from "react-icons/ai";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { createNewAdmin } from "../../../../redux/actions/superAdmin/adminAction";
import { Formik, Form } from "formik";
import * as Yup from "yup";
import InputWithIcon from "../../../../components/InputWithIcon";
import PasswordInputWithIcon from "../../../../components/PasswordInputWithIcon";
import BreadCrumbs from "../../Components/BreadCrumbs";
import StaffPermissions from "./StaffPermissions";

const CreateAdmin = () => {
  const { loading, error } = useSelector((state) => state.admins);
  const [selectedPermissions, setSelectedPermissions] = useState([]);
  const [formError, setFormError] = useState("");

  const navigate = useNavigate();

  const initialValues = {
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    passwordAgain: "",
    phoneNumber: "",
  };

  const validationSchema = Yup.object().shape({
    firstName: Yup.string().required("First Name is required"),
    lastName: Yup.string().required("Last Name is required"),
    email: Yup.string().email().required("Email is required"),
    password: Yup.string()
      .required("Password is required")
      .matches(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[!@#\$%\^&\*])(?=.{8,})/,
        "Must Contain 8 Characters, One Uppercase, One Lowercase, One Number and One Special Case Character"
      ),
    passwordAgain: Yup.string()
      .required("Password is required")
      .oneOf([Yup.ref("password"), null], "Password must match"),
    phoneNumber: Yup.number()
      .typeError("Phone number should be digits")
      .moreThan(999999999, "Not valid phone number"),
  });

  const dispatch = useDispatch();

  const handleCreateAdmin = async (value) => {
    setFormError("");
    if (!selectedPermissions.length) {
      setFormError("Select at least one permission for this staff account.");
      return;
    }
    try {
      await dispatch(createNewAdmin({ ...value, permissions: selectedPermissions })).unwrap();
      navigate("/admin/manageAdmins");
    } catch (createError) {
      setFormError(createError?.message || (typeof createError === "string" ? createError : "Could not create staff account."));
    }
  };

  return (
  <div className="p-5 w-full min-h-screen overflow-x-hidden md:overflow-visible text-sm">
  <div className="flex flex-col md:flex-row justify-between items-start md:items-center text-sm font-semibold gap-3 md:gap-0">
        <div>
          <h1 className="font-bold text-2xl">Create staff account</h1>
          <BreadCrumbs
            list={["Dashboard", "Staff accounts", "Create staff account"]}
          />
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            className="admin-button-fl w-full md:w-auto bg-gray-200 text-blue-700"
            onClick={() => navigate("/admin/manageAdmins")}
          >
            <AiOutlineClose />
            Cancel
          </button>
          {/* <button
            className="admin-button-fl bg-blue-700 text-white"
            onClick={() => navigate("create")}
          >
            <AiOutlinePlus />
            Create New Admin
          </button> */}
        </div>
      </div>
      <div className="mx-auto mt-5 max-w-xl">
        <Formik
          initialValues={initialValues}
          onSubmit={handleCreateAdmin}
          validationSchema={validationSchema}
        >
          <Form className="w-full">
            <InputWithIcon
              icon={<AiOutlineUser />}
              title="First Name"
              name="firstName"
              placeholder="Enter your first name"
            />
            <InputWithIcon
              icon={<AiOutlineUser />}
              title="Last Name"
              name="lastName"
              placeholder="Enter your last name"
            />
            <InputWithIcon
              icon={<AiOutlineMail />}
              title="Email"
              name="email"
              placeholder="Enter your email"
            />
            <PasswordInputWithIcon
              icon={<AiOutlineLock />}
              title="Password"
              name="password"
              placeholder="Enter your password"
            />
            <PasswordInputWithIcon
              icon={<AiOutlineLock />}
              title="Confirm Password"
              name="passwordAgain"
              placeholder="Confirm your password"
            />
            <InputWithIcon
              icon={<AiOutlinePhone />}
              title="Phone Number"
              name="phoneNumber"
              placeholder="Enter your phone number"
            />
            <StaffPermissions selected={selectedPermissions} onChange={setSelectedPermissions} disabled={loading} />
            <button
              type="submit"
              className="btn-blue text-white w-full my-3"
              disabled={loading}
            >
              {loading ? "Creating…" : "Create account"}
            </button>
            {(formError || error) && <p role="alert" className="my-2 text-red-700">{formError || error}</p>}
          </Form>
        </Formik>
      </div>
    </div>
  );
};

export default CreateAdmin;
