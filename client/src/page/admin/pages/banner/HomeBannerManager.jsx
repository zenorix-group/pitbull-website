import React, { useState, useEffect } from 'react';
import { URL } from '@/Common/api';
import { config, configMultiPart } from '@/Common/configurations';
import axios from 'axios';
import toast from 'react-hot-toast';
import { homeBannerSlots } from '@/lib/homeBannerSlots';
import { imageSizeGuide } from '@/lib/imageSizeGuide';

const HomeBannerManager = () => {
  const [banners, setBanners] = useState({
    banner1: { images: [], title: '', subtitle: '', isActive: true },
    banner2: { images: [], title: '', subtitle: '', isActive: false },
    banner3: { images: [], title: '', subtitle: '', isActive: false }
  });
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState({});
  // Titles being typed; saved with the Save title button.
  const [titles, setTitles] = useState({});

  // Fetch current banners
  useEffect(() => {
    fetchBanners();
  }, []);

  // Global carousel removed from admin UI per request; only per-banner images are managed here.

  const fetchBanners = async () => {
    try {
      const response = await axios.get(`${URL}/admin/home-banners`, config);
      if (response.data.homeBanners) {
        const hb = response.data.homeBanners;
        const normalize = (b) => {
          if (!b) return null;
          if (Array.isArray(b.images)) return b;
          if (b.image) return { ...b, images: [b.image] };
          return { ...b, images: [] };
        };
        setTitles({ banner1: hb.banner1?.title || '', banner2: hb.banner2?.title || '', banner3: hb.banner3?.title || '' });
        setBanners(prev => ({
          banner1: normalize(hb.banner1) || prev.banner1,
          banner2: normalize(hb.banner2) || prev.banner2,
          banner3: normalize(hb.banner3) || prev.banner3
        }));
      }
    } catch (error) {
      console.error('Error fetching banners:', error);
      // Don't show error toast on initial load if no banners exist yet
    } finally {
      setLoading(false);
    }
  };

  const updateBanner = async (bannerNumber, data, file = null) => {
    setUploading(prev => ({ ...prev, [bannerNumber]: true }));
    
    try {
      const formData = new FormData();
      if (file) {
        // file can be a FileList or a single File
        if (file instanceof FileList || Array.isArray(file)) {
          Array.from(file).forEach((f) => formData.append('images', f));
        } else {
          formData.append('images', file);
        }
      }

      // include optional data fields (title/subtitle/isActive)
      if (data) {
        Object.keys(data).forEach((k) => formData.append(k, data[k]));
      }

      const response = await axios.put(
        `${URL}/admin/home-banners/${bannerNumber}`,
        formData,
        configMultiPart
      );

  toast.success(`Banner updated successfully`);
  fetchBanners(); // Refresh data
    } catch (error) {
      console.error('Error updating banner:', error);
      toast.error(`Failed to update banner`);
    } finally {
      setUploading(prev => ({ ...prev, [bannerNumber]: false }));
    }
  };

  

  const deleteBanner = async (bannerNumber) => {
    try {
      await axios.delete(`${URL}/admin/home-banners/${bannerNumber}`, config);
      toast.success(`Banner deleted successfully`);
      fetchBanners();
    } catch (error) {
      console.error('Error deleting banner:', error);
      toast.error(`Failed to delete banner`);
    }
  };

  // A new picture replaces the current one: the homepage shows a single image per banner.
  const handleFileChange = async (bannerNumber, files) => {
    if (files && files.length > 0) {
      if (banners[bannerNumber]?.images?.length) {
        try { await axios.delete(`${URL}/admin/home-banners/${bannerNumber}`, config); } catch { toast.error('Could not replace the current image'); return; }
      }
      updateBanner(bannerNumber, {}, [files[0]]);
    }
  };

  const saveTitle = (bannerNumber) => updateBanner(bannerNumber, { title: (titles[bannerNumber] || '').trim() });

  const handleDeleteBannerImage = async (bannerNumber, img) => {
    try {
      await axios.delete(`${URL}/admin/home-banners/${bannerNumber}?image=${encodeURIComponent(img)}`, config);
      toast.success('Image removed');
      fetchBanners();
    } catch (err) {
      console.error('Failed to delete banner image', err);
      toast.error('Failed to remove image');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="w-full bg-white p-5 rounded-lg">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-bold text-gray-700">Home Banner Management</h2>
        <div className="text-sm text-gray-500">
          Each banner appears in a different place on the home page
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {Object.entries(banners).map(([bannerKey, banner], index) => (
          <div
            key={bannerKey}
            className="border rounded-lg p-4 border-gray-200"
          >
            <div className="flex flex-col mb-4">
              <h3 className="font-semibold text-lg">
                Banner {index + 1}
              </h3>
              <span className="text-xs text-blue-600 bg-blue-50 px-2 py-1 rounded mt-1 inline-block">
                {homeBannerSlots[bannerKey]}
              </span>
            </div>

            {/* Image Preview */}
            <div className="mb-4">
              {banner.images && banner.images.length > 0 ? (
                <div className="flex gap-2 flex-wrap">
                  {banner.images.map((img, idx) => (
                    <div key={idx} className="relative w-32 h-20 rounded-md overflow-hidden">
                      <img src={img?.startsWith?.('http') ? img : `${URL}/img/${img}`} alt={`b-${idx}`} className="w-full h-full object-cover" />
                      <div className="absolute top-1 right-1">
                        <button onClick={() => handleDeleteBannerImage(bannerKey, img)} className="bg-black text-white text-xs px-2 py-1 rounded">x</button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="w-full h-32 bg-gray-100 flex items-center justify-center rounded-md">
                  <span className="text-gray-400">No Image</span>
                </div>
              )}
            </div>

            {/* File Upload */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {banner.images?.length ? 'Replace image' : 'Upload image'}
              </label>
              <p className="mb-2 text-xs text-gray-500">{imageSizeGuide.homeBanner}</p>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleFileChange(bannerKey, e.target.files)}
                className="w-full text-sm border border-gray-300 rounded-md p-2"
                disabled={uploading[bannerKey]}
              />
              {uploading[bannerKey] && (
                <p className="text-xs text-blue-500 mt-1">Uploading...</p>
              )}
            </div>

            {/* Title */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2" htmlFor={`banner-title-${bannerKey}`}>Banner title</label>
              <p className="mb-2 text-xs text-gray-500">Press Enter for a new line. Leave empty to keep the default title.</p>
              <textarea
                id={`banner-title-${bannerKey}`}
                rows={2}
                maxLength={80}
                value={titles[bannerKey] || ''}
                onChange={(e) => setTitles(prev => ({ ...prev, [bannerKey]: e.target.value }))}
                className="w-full text-sm border border-gray-300 rounded-md p-2"
              />
              <button type="button" onClick={() => saveTitle(bannerKey)} disabled={uploading[bannerKey] || (titles[bannerKey] || '').trim() === (banner.title || '')} className="mt-2 w-full bg-blue-600 text-white py-2 px-4 rounded-md text-sm hover:bg-blue-700 disabled:opacity-50">Save title</button>
            </div>

            {/* Delete Button (clear all images) */}
            {banner.images && banner.images.length > 0 && (
              <button
                onClick={() => deleteBanner(bannerKey)}
                className="w-full bg-black text-white py-2 px-4 rounded-md text-sm hover:bg-gray-900"
              >
                Remove image (use the default)
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Instructions */}
      <div className="mt-6 p-4 bg-blue-50 rounded-md">
        <h4 className="font-semibold text-blue-800 mb-2">Instructions:</h4>
        <ul className="text-sm text-blue-700 space-y-1">
          <li>Each banner has a default picture and title. Upload an image or save a title to replace them.</li>
          <li>One image per banner: uploading a new one replaces the old one.</li>
          <li>{imageSizeGuide.homeBanner}</li>
        </ul>
      </div>
    </div>
  );
};

export default HomeBannerManager;
