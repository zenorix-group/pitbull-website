import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import axios from "axios";
import { URL } from "@common/api";
import { config } from "../../../../Common/configurations";
import { getImageUrl } from "../../../../Common/functions";
import { updateCategory } from "../../../../redux/actions/admin/categoriesAction";
import BreadCrumbs from "../../Components/BreadCrumbs";
import CategoryForm from "./CategoryForm";

export default function EditCategory() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { id } = useParams();
  const user = useSelector((state) => state.user.user);
  const [category, setCategory] = useState(null);
  const [error, setError] = useState("");
  const canEdit = user?.role === "superAdmin" ||
    user?.permissions?.some((permission) => ["categories", "categories:edit"].includes(permission));

  useEffect(() => {
    const controller = new AbortController();
    setError("");
    setCategory(null);
    axios.get(`${URL}/admin/category/${id}`, { ...config, signal: controller.signal })
      .then(({ data }) => setCategory(data.category))
      .catch((failure) => {
        if (!controller.signal.aborted) {
          setError(failure.response?.data?.error || "Could not load the category.");
        }
      });
    return () => controller.abort();
  }, [id]);

  const saveCategory = async (formData) => {
    await dispatch(updateCategory({ id, formData })).unwrap();
    navigate("/admin/categories");
  };

  return (
    <div className="w-full overflow-y-auto p-5 text-sm">
      <h1 className="text-2xl font-bold">Edit Category</h1>
      <BreadCrumbs list={["Dashboard", "Category List", "Edit Category"]} />
      <div className="admin-div mt-4 max-w-2xl">
        {category?._id === id ? (
          <CategoryForm
            key={id}
            category={{ ...category, imageSrc: getImageUrl(category.imgURL, URL) }}
            onSave={saveCategory}
            onCancel={() => navigate(-1)}
            readOnly={user?.preview || !canEdit}
          />
        ) : error ? <p role="alert" className="text-[#a53030]">{error}</p> : (
          <p role="status" className="text-[#495347]">Loading category…</p>
        )}
      </div>
    </div>
  );
}
