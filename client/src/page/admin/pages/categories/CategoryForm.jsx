import React, { useEffect, useId, useState } from "react";
import { AiOutlineClose } from "react-icons/ai";
import { imageSizeGuide } from "@/lib/imageSizeGuide";

export function canAddCategory(user) {
  return !user?.preview && (
    user?.role === "superAdmin" ||
    user?.permissions?.some((permission) => ["categories", "categories:add"].includes(permission))
  );
}

export default function CategoryForm({ category, onSave, onCancel, readOnly = false }) {
  const id = useId();
  const [image, setImage] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [imageError, setImageError] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!image) {
      setPreviewUrl("");
      return;
    }
    const url = URL.createObjectURL(image);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);

  const chooseImage = (event) => {
    const file = event.target.files[0];
    if (!file) return;
    event.target.value = "";
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setImageError("Choose a JPEG, PNG or WebP image up to 5 MB.");
      return;
    }
    setImageError("");
    setImage(file);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (readOnly || saving || imageError) return;
    const data = new FormData(event.currentTarget);
    const name = data.get("name").trim();
    if (!name) {
      setError("Enter a category name.");
      return;
    }
    data.set("name", name);
    data.set("description", data.get("description").trim());
    if (image) data.set("imgURL", image);

    setSaving(true);
    setError("");
    try {
      await onSave(data);
    } catch (failure) {
      setError(typeof failure === "string" ? failure : failure?.message || "Could not save the category.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="space-y-3" onSubmit={handleSubmit} aria-busy={saving}>
      <div>
        <label htmlFor={`${id}-name`} className="admin-label">Category name (required)</label>
        <input id={`${id}-name`} name="name" className="admin-input" defaultValue={category?.name} required disabled={saving} />
      </div>
      <div>
        <label htmlFor={`${id}-description`} className="admin-label">Category description (optional)</label>
        <textarea id={`${id}-description`} name="description" className="admin-input" rows={3} defaultValue={category?.description} disabled={saving} />
      </div>
      <div>
        <label htmlFor={`${id}-image`} className="admin-label">Category image (optional)</label>
        <input
          id={`${id}-image`}
          className="admin-input"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-describedby={`${id}-image-help`}
          onChange={chooseImage}
          disabled={saving}
        />
        <p id={`${id}-image-help`} className="mt-1 text-xs text-[#495347]">JPEG, PNG or WebP up to 5 MB. {imageSizeGuide.category}</p>
        {imageError && <p role="alert" className="mt-1 text-[#a53030]">{imageError}</p>}
        {(previewUrl || category?.imageSrc) && (
          <div className="relative mt-2 inline-block">
            <img src={previewUrl || category.imageSrc} alt="Category image preview" className="h-24 w-24 rounded-md border object-contain" />
            {image && (
              <button
                type="button"
                aria-label="Remove selected image"
                title="Remove selected image"
                className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-black text-white shadow-md transition hover:bg-[#a53030] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9cff00] disabled:opacity-50"
                onClick={() => { setImage(null); setImageError(""); }}
                disabled={saving}
              >
                <AiOutlineClose size={12} aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>
      {category && (
        <div>
          <label htmlFor={`${id}-status`} className="admin-label">Status</label>
          <select id={`${id}-status`} name="isActive" className="admin-input" defaultValue={String(category.isActive)} disabled={saving}>
            <option value="true">Active</option>
            <option value="false">Blocked</option>
          </select>
        </div>
      )}
      {error && <p role="alert" className="text-[#a53030]">{error}</p>}
      {readOnly && <p className="text-[#495347]">Sign in with category permissions to save.</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="admin-button-fl bg-black disabled:opacity-50" disabled={saving || readOnly || Boolean(imageError)}>
          {saving ? "Saving…" : category ? "Save Category" : "Create Category"}
        </button>
        <button type="button" className="admin-button-fl bg-gray-200" onClick={onCancel} disabled={saving}>Cancel</button>
      </div>
    </form>
  );
}
