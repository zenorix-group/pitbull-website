import React, { useEffect, useRef, useState } from "react";
import { AiOutlineSave, AiOutlineClose } from "react-icons/ai";
import { useNavigate, useParams } from "react-router-dom";
import { useDispatch } from "react-redux";
import { editCoupon } from "../../../../redux/actions/admin/couponsAction";
import BreadCrumbs from "../../Components/BreadCrumbs";
import { Formik, Form, Field, ErrorMessage } from "formik";
import * as Yup from "yup";
import ConfirmModal from "../../../../components/ConfirmModal";
import axios from "axios";
import { URL } from "../../../../Common/api";
import { config } from "../../../../Common/configurations";
import {
  getPassedDateOnwardDateForInput,
  getTodayOnwardDateForInput,
  getTomorrowOnwardsDateForInput,
} from "../../../../Common/functions";

const CreateCoupon = () => {
  const dispatch = useDispatch();
  const { id } = useParams();

  const navigate = useNavigate();
  const formikRef = useRef(null);

  // Enabling confirm modal for editing
  const [showModal, setShowModal] = useState(false);
  const toggleModel = () => {
    setShowModal(!showModal);
  };
  const [formData, setFormData] = useState(new FormData());
  const showConfirm = (value) => {
    toggleModel();
    setFormData(value);
  };

  // Editing the coupon
  const dispatchEditCoupon = () => {
    dispatch(editCoupon({ id, formData }));
    toggleModel();
    navigate(-1);
  };

  const [products, setProducts] = useState([]);

  // Form-ik Initial values
  const [initialValues, setInitialValues] = useState({
    code: "",
    description: "",
    type: "",
    value: "",
    minimumPurchaseAmount: "",
    maximumUses: "",
    startDate: "",
    expirationDate: "",
    used: "",
    isActive: "",
    isFirstOrder: false,
    isFlashSale: false,
    applicableProducts: [],
  });

  const validationSchema = Yup.object().shape({
    code: Yup.string().required("Code is required"),
    description: Yup.string().required("Description is required"),
    type: Yup.string().required("Type is required"),
    value: Yup.number().min(0).required("Value is required"),
    minimumPurchaseAmount: Yup.number().min(0).required("Value is required"),
    maximumUses: Yup.number().min(0).required("Value is required"),
    isFirstOrder: Yup.boolean(),
    expirationDate: Yup.date().when("isFirstOrder", {
      is: true,
      then: (schema) => schema.notRequired(),
      otherwise: (schema) => schema.required("Expiry date is required"),
    }),
  });

  useEffect(() => {
    const loadInitialData = async () => {
      try {
        const { data: couponData } = await axios.get(`${URL}/admin/coupon/${id}`, config);
        const { data: prodData } = await axios.get(`${URL}/admin/products?limit=200`, config);
        setProducts(prodData.products || []);

        setInitialValues({
          ...couponData.coupon,
          startDate: couponData.coupon.startDate ? getPassedDateOnwardDateForInput(couponData.coupon.startDate) : "",
          expirationDate: getPassedDateOnwardDateForInput(
            couponData.coupon.expirationDate
          ),
          isFirstOrder: !!couponData.coupon.isFirstOrder,
          applicableProducts: couponData.coupon.applicableProducts || [],
        });
      } catch (error) {
        console.error(error);
      }
    };
    loadInitialData();
  }, []);
  // Date limiting
  const dateFromTomorrow = getTomorrowOnwardsDateForInput();
  const dateFromToday = getTodayOnwardDateForInput();

  return (
    <>
      {showModal && (
        <ConfirmModal
          negativeAction={toggleModel}
          positiveAction={dispatchEditCoupon}
          title="Confirm Edit?"
        />
      )}
      <div className="p-5 w-full overflow-y-scroll text-sm">
        {/* Top Bar */}
  <div className="flex flex-col md:flex-row justify-between items-start md:items-center font-semibold gap-3 md:gap-0">
          <div>
            <h1 className="font-bold text-2xl">Create Coupon</h1>
            {/* Bread Crumbs */}
            <BreadCrumbs list={["Dashboard", "Coupon List", "Create Coupon"]} />
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              className="admin-button-fl w-full md:w-auto bg-gray-200 text-blue-700"
              onClick={() => navigate(-1)}
            >
              <AiOutlineClose />
              Cancel
            </button>
            <button
              type="submit"
              className="admin-button-fl w-full md:w-auto bg-blue-700 text-white"
              onClick={() => {
                formikRef.current.submitForm();
              }}
            >
              <AiOutlineSave />
              Save
            </button>
          </div>
        </div>
        {/* Category Information */}
        <Formik
          innerRef={formikRef}
          initialValues={initialValues}
          onSubmit={showConfirm}
          validationSchema={validationSchema}
          enableReinitialize
        >
          {({ values, setFieldValue }) => (
            <Form className="lg:flex gap-5 items-start">
            <div className="admin-div lg:w-2/3">
              <p>
                <label htmlFor="code" className="admin-label">
                  Code
                </label>
              </p>
              <Field
                name="code"
                placeholder="Type the coupon code here"
                className="admin-input uppercase"
              />
              <ErrorMessage
                className="text-sm text-black"
                name="code"
                component="span"
              />

              <p>
                <label htmlFor="description" className="admin-label">
                  Coupon Description
                </label>
              </p>
              <Field
                name="description"
                as="textarea"
                className="admin-input h-36 lg:h-64"
                placeholder="Type the coupon description here"
              />
              <ErrorMessage
                className="text-sm text-black"
                name="description"
                component="span"
              />

              <p>
                <label htmlFor="type" className="admin-label">
                  Coupon Type
                </label>
              </p>
              <Field as="select" name="type" className="capitalize admin-input">
                <option value="percentage">Percentage</option>
                <option value="fixed">Fixed</option>
              </Field>
              <ErrorMessage
                name="type"
                component="div"
                className="text-black"
              />

              <p className="flex items-center gap-2 mt-6">
                <Field
                  type="checkbox"
                  name="isFirstOrder"
                  id="isFirstOrder"
                  className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                />
                <label htmlFor="isFirstOrder" className="admin-label !mb-0 cursor-pointer text-sm font-semibold text-gray-700">
                  First Order Only (Valid for user's first purchase only)
                </label>
              </p>
              <ErrorMessage
                name="isFirstOrder"
                component="div"
                className="text-red-500 text-xs"
              />

              {/* Selected Products list */}
              <div className="mt-8 pt-6 border-t border-gray-100">
                <p className="admin-label !mb-1">Applicable Products (Optional)</p>
                <p className="text-xs text-gray-500 mb-3">
                  If selected, this coupon will only apply to these products. Leave empty to apply to all products.
                </p>
                <div className="max-h-60 overflow-y-auto border border-gray-200 rounded-lg p-3 space-y-2 bg-white">
                  {products.map((product) => {
                    const isChecked = values.applicableProducts.includes(product._id);
                    return (
                      <label key={product._id} className="flex items-center gap-3 p-1 hover:bg-gray-50 rounded cursor-pointer text-sm">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            const nextVal = e.target.checked
                              ? [...values.applicableProducts, product._id]
                              : values.applicableProducts.filter((id) => id !== product._id);
                            setFieldValue("applicableProducts", nextVal);
                          }}
                          className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                        />
                        <span className="font-medium text-gray-700">{product.name}</span>
                        <span className="text-gray-400 text-xs">({product.category?.name || "No Category"})</span>
                        <span className="ml-auto text-gray-500 text-xs">⃃ {product.price}</span>
                      </label>
                    );
                  })}
                  {products.length === 0 && (
                    <p className="text-gray-400 text-sm">Loading products...</p>
                  )}
                </div>
              </div>
            </div>

            <div className="lg:w-1/3">
              <div className="admin-div">
                <p>
                  <label htmlFor="isActive" className="admin-label">
                    Is Active
                  </label>
                </p>
                <Field
                  as="select"
                  name="isActive"
                  className="capitalize admin-input"
                >
                  <option value={true}>active</option>
                  <option value={false}>block</option>
                </Field>
                <ErrorMessage
                  name="isActive"
                  component="div"
                  className="text-black"
                />
                <p>
                  <label htmlFor="used" className="admin-label">
                    Used so far (Cannot change)
                  </label>
                </p>
                <Field
                  name="used"
                  className="capitalize admin-input"
                  disabled={true}
                />
                <ErrorMessage
                  name="used"
                  component="div"
                  className="text-black"
                />
              </div>

              <div className="admin-div">
                <p>
                  <label htmlFor="value" className="admin-label">
                    Value
                  </label>
                </p>
                <Field
                  name="value"
                  placeholder="Type the coupon code here"
                  className="admin-input"
                />
                <ErrorMessage
                  className="text-sm text-black"
                  name="value"
                  component="span"
                />
                <p>
                  <label
                    htmlFor="minimumPurchaseAmount"
                    className="admin-label"
                  >
                    Minimum Purchase Amount
                  </label>
                </p>
                <Field
                  name="minimumPurchaseAmount"
                  placeholder="Type the coupon code here"
                  className="admin-input"
                />
                <ErrorMessage
                  className="text-sm text-black"
                  name="minimumPurchaseAmount"
                  component="span"
                />
                <p>
                  <label htmlFor="maximumUses" className="admin-label">
                    Maximum Uses
                  </label>
                </p>
                <Field
                  name="maximumUses"
                  placeholder="Type the coupon code here"
                  className="admin-input"
                />
                <ErrorMessage
                  className="text-sm text-black"
                  name="maximumUses"
                  component="span"
                />
              </div>
              <div className="admin-div">
                <label htmlFor="startDate" className="admin-label">Promotion start date (optional)</label>
                <p className="mb-2 text-xs text-gray-500">Leave blank to make the coupon available as soon as it is active.</p>
                <Field name="startDate" type="date" min={dateFromToday} className="admin-input" />
                <label className="mt-4 flex items-center gap-2 text-sm font-medium text-gray-800">
                  <Field name="isFlashSale" type="checkbox" className="h-4 w-4" /> Show in the active flash sale strip
                </label>
              </div>
              {!values.isFirstOrder && (
                <div className="admin-div">
                  <p>
                    <label htmlFor="expirationDate" className="admin-label">
                      Expiry Date
                    </label>
                  </p>
                  <Field
                    name="expirationDate"
                    type="date"
                    min={dateFromTomorrow}
                    placeholder="Type the coupon code here"
                    className="admin-input"
                  />
                  <ErrorMessage
                    className="text-sm text-black"
                    name="expirationDate"
                    component="span"
                  />
                </div>
              )}
            </div>
          </Form>
          )}
        </Formik>
      </div>
    </>
  );
};

export default CreateCoupon;
