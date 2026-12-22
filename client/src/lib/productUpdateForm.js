// Builds the PATCH body for a product edit: changed values only, with every
// list and object sent once as JSON, which is how the server reads them.
const JSON_FIELDS = ["attributes", "application", "industries", "features"];
// Handled separately below, or owned by the server.
const SKIPPED = [
  "faqs", "technicalOverview", "safetyBadges", "featurePoints", "moreImageURL", "offer",
  "_id", "__v", "createdAt", "updatedAt", "rating", "numberOfReviews",
];

export function productUpdateForm(edited, original, { thumbnail, images = [], technicalImage, technicalOverview } = {}) {
  const form = new FormData();

  for (const [key, value] of Object.entries(edited)) {
    if (SKIPPED.includes(key) || value === original[key] || value === undefined) continue;
    if (JSON_FIELDS.includes(key)) form.append(key, JSON.stringify(value || []));
    else form.append(key, value ?? "");
  }

  const removed = (original.moreImageURL || []).filter((url) => !(edited.moreImageURL || []).includes(url));
  if (removed.length) form.append("imagesToDelete", JSON.stringify(removed));
  images.forEach((file) => form.append("moreImageURL", file));
  if (thumbnail) form.append("imageURL", thumbnail);
  if (technicalImage) form.append("technicalOverviewImage", technicalImage);

  const faqs = (edited.faqs || [])
    .map((faq) => ({ question: (faq?.question || "").trim(), answer: (faq?.answer || "").trim() }))
    .filter((faq) => faq.question && faq.answer);
  form.append("faqs", JSON.stringify(faqs));
  form.append("technicalOverview", JSON.stringify(technicalOverview || edited.technicalOverview || {}));
  form.append("safetyBadges", JSON.stringify(edited.safetyBadges || []));
  form.append("featurePoints", JSON.stringify(edited.featurePoints || []));
  return form;
}
