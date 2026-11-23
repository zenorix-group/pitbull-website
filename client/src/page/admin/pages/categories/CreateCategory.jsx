import React from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { createNewCategory } from "../../../../redux/actions/admin/categoriesAction";
import BreadCrumbs from "../../Components/BreadCrumbs";
import CategoryForm, { canAddCategory } from "./CategoryForm";

export default function CreateCategory() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const user = useSelector((state) => state.user.user);

  const goBack = () => navigate(-1);
  const saveCategory = async (data) => {
    await dispatch(createNewCategory(data)).unwrap();
    navigate("/admin/categories");
  };

  return (
    <div className="w-full overflow-y-auto p-5 text-sm">
      <h1 className="text-2xl font-bold">Create Category</h1>
      <BreadCrumbs list={["Dashboard", "Category List", "Create Category"]} />
      <div className="admin-div mt-4 max-w-2xl">
        <CategoryForm onSave={saveCategory} onCancel={goBack} readOnly={!canAddCategory(user)} />
      </div>
    </div>
  );
}
