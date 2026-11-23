import React, { useEffect, useRef, useState } from "react";
import ImageUploadIcon from "./ImageUploadIcon";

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

const CustomFileInput = ({ onChange, showCover = false, describedBy }) => {
  const [files, setFiles] = useState([]);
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
          <ul className="mt-3 flex flex-wrap justify-center gap-3">
            {files.map((file, index) => (
              <li key={imageKey(file)} className="w-36 rounded-lg border border-[#394136] bg-[#171b16] p-2">
                <ImagePreview file={file} />
                <p className="mt-2 truncate text-xs" title={file.name}>{file.name}</p>
                <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-xs">
                  {showCover && (index === 0 ? (
                    <span className="rounded bg-[#dfffad] px-2 py-0.5 font-semibold text-[#244611]">Cover</span>
                  ) : (
                    <button
                      type="button"
                      className="relative z-10 underline"
                      aria-label={`Make cover: ${file.name}`}
                      onClick={() => updateFiles([file, ...files.filter((image) => image !== file)])}
                    >
                      Make cover
                    </button>
                  ))}
                  <button
                    type="button"
                    className="relative z-10 underline"
                    aria-label={`Remove ${file.name}`}
                    onClick={() => updateFiles(files.filter((image) => image !== file))}
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <button type="button" className="relative z-10 mt-3 text-sm underline" onClick={() => updateFiles([])}>
            Clear all images
          </button>
        </>
      )}
    </div>
  );
};

export default CustomFileInput;
