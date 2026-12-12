/*
 * Every editable piece of homepage text, with its default. The admin "Homepage text" page is built
 * from this list and the homepage reads the same keys, so add new text here.
 * In multiline fields a new line starts a new line on screen, and *stars* make words green.
 */
const field = (key, label, text, multiline = false) => ({ key, label, default: text, multiline });
const category = (id, name, tagline, description, button) => [
  field(`${id}Tagline`, `${name}: short line on its card`, tagline),
  field(`${id}Description`, `${name}: description of its section`, description, true),
  field(`${id}Button`, `${name}: section button`, button),
];

export const HOME_SECTIONS = [
  { id: 'hero', title: 'Top banner (video)', note: 'The first screen of the homepage, over the video.', fields: [
    field('heroTitle', 'Main title', 'Engineered *for better*\nsafety', true),
    field('heroText', 'Description', 'A global-ready product shopping experience for safety shoes, industrial work wear and high-visibility PPE — built for distributors, contractors and professional teams.', true),
    field('heroPrimary', 'Green button', 'Explore products'),
    field('heroSecondary', 'Second button', 'Request bulk quote'),
    field('stat1Value', 'Box 1: large text', '3'), field('stat1Label', 'Box 1: small text', 'Main categories'),
    field('stat2Value', 'Box 2: large text', 'S1P/S3'), field('stat2Label', 'Box 2: small text', 'Safety ready'),
    field('stat3Value', 'Box 3: large text', 'B2B'), field('stat3Label', 'Box 3: small text', 'Bulk enquiry'),
  ] },
  { id: 'strip', title: 'Strip below the banner', note: 'The three columns directly under the video.', fields: [
    field('strip1Title', 'Column 1: title', 'Safety shoes'), field('strip1Text', 'Column 1: description', 'Sports, executive, premium and ESD styles'),
    field('strip2Title', 'Column 2: title', 'Work wear'), field('strip2Text', 'Column 2: description', 'Coverall, jacket, trouser and work uniforms'),
    field('strip3Title', 'Column 3: title', 'Safety vest'), field('strip3Text', 'Column 3: description', 'Reflective and high-visibility PPE range'),
  ] },
  { id: 'categories', title: 'Shop by category', note: 'The four category cards. Choose which categories appear in Catalog → Categories → Homepage categories; card titles are the category names.', fields: [
    field('categoriesEyebrow', 'Small label', 'Shop by category'),
    field('categoriesTitle', 'Section title', 'Three clear paths\nfor every buyer.', true),
    field('categoriesText', 'Description', 'The homepage instantly guides customers into the main product families instead of feeling only like a brand presentation page.', true),
    field('categoriesButton', 'Button', 'View all'),
  ] },
  { id: 'categorySections', title: 'Category product sections', note: 'One section per category, with its products. Choose the categories and their products in Catalog → Categories → Homepage categories; section titles are the category names.', fields: [
    ...category('executive', 'Category 1', 'Premium Style. Professional Protection.', 'Cleaner, sharper safety footwear for supervisors, engineers and client-facing teams.', 'Shop executive shoes'),
    ...category('sport', 'Category 2', 'Lightweight Comfort. Dynamic Performance.', 'Performance-inspired safety shoes for active teams, site movement and daily use.', 'Shop sport style shoes'),
    ...category('esd', 'Category 3', 'Advanced Protection. Controlled Static Discharge.', 'Dedicated ESD footwear for electrical, electronics and static-sensitive work zones.', 'Shop ESD shoes'),
    ...category('industrial', 'Category 4', 'Heavy-Duty Protection. Maximum Durability.', 'Rugged safety footwear built for construction, logistics and heavy industry.', 'Shop industrial shoes'),
  ] },
  { id: 'banners', title: 'Picture banners', note: 'Buttons and titles on the built-in banners. The wording drawn inside the green and bulk-order pictures is part of the image and cannot be edited here. The three uploaded banners are managed under Storefront content → Banners.', fields: [
    field('greenButton', 'Green banner: button', 'Shop safety shoes'),
    field('redTitle', 'Red banner: title', 'One brand.\nMultiple buyer\nmissions.', true),
    field('redButton', 'Red banner: button', 'Shop safety shoes'),
    field('bulkPrimary', 'Bulk-order banner: first button', 'Request quote'),
    field('bulkSecondary', 'Bulk-order banner: second button', 'View products'),
  ] },
  { id: 'safety', title: 'Safety system video', note: 'The section with the second video.', fields: [
    field('safetyEyebrow', 'Small label', 'Safety system'),
    field('safetyTitle', 'Section title', 'Every detail has\na job.', true),
    field('safetyText', 'Description', 'Product storytelling stays simple, credible and visual. This section can later connect to real certification details, outsole specs and product comparison filters.', true),
  ] },
  { id: 'range', title: 'Full range', note: 'The grid with all products.', fields: [
    field('rangeEyebrow', 'Small label', 'All products · Shop PITBULL'),
    field('rangeTitle', 'Section title', 'The full\nrange.', true),
    field('rangeText', 'Description', 'Certified safety footwear for every kind of workday — executive, sport style, ESD and heavy-duty industrial. Protective toe caps, slip-resistant soles and all-day comfort, ready to order.', true),
    field('rangeButton', 'Button under the products', 'View all products'),
  ] },
  { id: 'testimonials', title: 'Testimonials', note: 'The review slider near the bottom.', fields: [
    field('testimonialsEyebrow', 'Small label', 'Field tested'),
    field('testimonialsTitle', 'Section title', 'Built for the job. Trusted\n*in the field*.', true),
    field('testimonialsText', 'Description', 'Real workers. Real environments. Real protection.'),
    field('review1Name', 'Review 1: name', 'User 1'), field('review1Role', 'Review 1: job', 'Site Supervisor (Construction)'),
    field('review1Quote', 'Review 1: quote', "These boots have seen more rebar and concrete than I can count. The comfort right out of the box is incredible, and they hold up to the absolute worst conditions on site. They don't just protect my feet; they keep me standing strong for 12 hours straight.", true),
    field('review2Name', 'Review 2: name', 'User 2'), field('review2Role', 'Review 2: job', 'Warehouse Operations (Logistics)'),
    field('review2Quote', 'Review 2: quote', "In logistics, you are constantly moving. The toe protection is exactly what I need around heavy pallets, but it's the stability and ankle support that really set these apart. Best safety shoes I've owned in a decade.", true),
    field('review3Name', 'Review 3: name', 'User 3'), field('review3Role', 'Review 3: job', 'Maintenance Technician (Industrial)'),
    field('review3Quote', 'Review 3: quote', "Slick floors, oil spills, and heavy machinery are my daily reality. The traction on the PITBULLs is unmatched. I feel completely secure and grounded no matter where I'm working in the plant. True heavy-duty performance.", true),
  ] },
];

export const HOME_DEFAULTS = Object.fromEntries(HOME_SECTIONS.flatMap(section => section.fields.map(item => [item.key, item.default])));

/** Saved text over the defaults; an empty field falls back to the default. */
export function mergeHomeContent(saved) {
  return Object.fromEntries(Object.entries(HOME_DEFAULTS).map(([key, text]) =>
    [key, typeof saved?.[key] === 'string' && saved[key].trim() ? saved[key] : text]));
}
