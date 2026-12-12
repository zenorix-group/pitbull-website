import React, { useEffect, useRef, useState } from "react";
import { AiFillStar, AiOutlineDelete, AiOutlineStar } from "react-icons/ai";
import ImageUploadIcon from "./ImageUploadIcon";

// Shared look for the small outlined buttons on each image card.
const actionButton =
  "inline-flex items-center justify-center gap-1.5 rounded-md border bg-transparent px-2 py-1.5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a3ff12]";

const imageKey = (file) => JSON.stringify([file.name, file.size, file.lastModified]);

function ImagePreview({ file }) {
  const [url, setUrl] = useState("");

  useEffect(() => {
    const previewUrl = URL.createObjectURL(file);
    setUrl(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [file]);

  return url && <img src={url} alt="" className="h-20 w-full rounded object-contain" />;
}

const CustomFileInput = ({ onChange, showCover = false, describedBy, initialFiles = [] }) => {
  const [files, setFiles] = useState(initialFiles);
  const [isDragging, setIsDragging] = useState(false);
  const [hasUnsupportedFiles, setHasUnsupportedFiles] = useState(false);
  const fileInputRef = useRef(null);

  const updateFiles = (nextFiles) => {
    setFiles(nextFiles);
    onChange(nextFiles);
    setHasUnsupportedFiles(false);
  };

  const addFiles = (selection) => {
    const nextFiles = new Map(files.map((file) => [imageKey(file), file]));
    let hasUnsupportedFiles = false;
    for (const file of selection) {
      if (!file.type.startsWith("image/")) {
        hasUnsupportedFiles = true;
        continue;
      }
      const key = imageKey(file);
      if (!nextFiles.has(key)) nextFiles.set(key, file);
    }
    updateFiles([...nextFiles.values()]);
    setHasUnsupportedFiles(hasUnsupportedFiles);
  };

  return (
    <div
      className={`relative rounded-lg border-2 border-dashed px-4 py-6 text-center text-[#edf0e7] ${
        isDragging ? "border-[#a3ff12] bg-[#1c2a14]" : "border-[#394136] bg-[#10130f]"
      }`}
      onDragOver={(event) => {
        event.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setIsDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setIsDragging(false);
        addFiles(event.dataTransfer.files);
      }}
    >
      <div className="flex justify-center">
        <ImageUploadIcon />
      </div>
      <p className="my-2 text-sm text-[#b5bfb0]">Drag and drop images here or choose files.</p>
      <button
        type="button"
        className="bg-black px-4 py-2 text-sm font-semibold after:absolute after:-inset-0.5 after:cursor-pointer after:rounded-lg after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-[#a3ff12]"
        aria-describedby={describedBy}
        onClick={() => fileInputRef.current.click()}
      >
        {files.length ? "Add more images" : "Choose images"}
      </button>
      <input
        type="file"
        ref={fileInputRef}
        onChange={(event) => {
          if (event.target.files.length) addFiles(event.target.files);
          event.target.value = "";
        }}
        accept="image/*"
        multiple
        className="hidden"
      />
      {hasUnsupportedFiles && (
        <p role="alert" className="mt-2 text-sm text-[#ffc0b8]">Only image files can be added.</p>
      )}
      {files.length > 0 && (
        <>
          <p role="status" className="mt-3 text-sm text-[#b5bfb0]">
            {files.length} {files.length === 1 ? "image" : "images"} selected
          </p>
          {/* z-10 keeps the previews above the drop zone's click area, so clicking a card doesn't open the file picker. */}
          <ul className="relative z-10 mt-3 flex flex-wrap justify-center gap-3 cursor-default">
            {files.map((file, index) => (
              <li key={imageKey(file)} className="w-40 rounded-lg border border-[#394136] bg-[#171b16] p-2">
                <div className="relative">
                  <ImagePreview file={file} />
                  {showCover && index === 0 && (
                    <span className="absolute left-1 top-1 inline-flex items-center gap-1 rounded bg-[#a3ff12] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#10130f]">
                      <AiFillStar aria-hidden="true" /> Cover
                    </span>
                  )}
                </div>
                <p className="mt-2 truncate text-xs text-[#b5bfb0]" title={file.name}>{file.name}</p>
                <div className="mt-2 flex flex-col gap-1.5 text-xs font-semibold">
                  {showCover && index !== 0 && (
                    <button
                      type="button"
                      className={`${actionButton} w-full border-[#5a6656] text-[#edf0e7] hover:!border-[#a3ff12] hover:text-[#a3ff12]`}
                      aria-label={`Make cover: ${file.name}`}
                      onClick={() => updateFiles([file, ...files.filter((image) => image !== file)])}
                    >
                      <AiOutlineStar aria-hidden="true" /> Make cover
                    </button>
                  )}
                  <button
                    type="button"
                    className={`${actionButton} w-full border-[#7a3a34] text-[#ffc0b8] hover:!border-[#ff6b5e] hover:bg-[#3a1714]`}
                    aria-label={`Remove ${file.name}`}
                    onClick={() => updateFiles(files.filter((image) => image !== file))}
                  >
                    <AiOutlineDelete aria-hidden="true" /> Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {files.length > 1 && (
            <button
              type="button"
              className={`${actionButton} relative z-10 mx-auto mt-4 px-4 py-2 text-sm font-semibold border-[#7a3a34] text-[#ffc0b8] hover:!border-[#ff6b5e] hover:bg-[#3a1714]`}
              onClick={() => updateFiles([])}
            >
              <AiOutlineDelete aria-hidden="true" /> Clear all images
            </button>
          )}
        </>
      )}
    </div>
  );
};

export default CustomFileInput;
