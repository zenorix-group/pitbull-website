const Setting = require('../../model/settingModel');

// Only these settings may be read without signing in. Everything else stored
// in the settings collection (markets, rewards, cart recovery, and anything
// added later) stays admin-only unless it is deliberately added here.
// popup_promo: the storefront newsletter / promo popup (client NewsletterModal).
// home_content: the editable homepage titles and descriptions.
const PUBLIC_SETTING_KEYS = new Set(['popup_promo', 'home_content', 'home_categories']);

exports.getPublicSetting = async (req, res) => {
  try {
    const { key } = req.params;
    if (!PUBLIC_SETTING_KEYS.has(key)) return res.status(404).json({ error: 'Setting not found.' });
    const s = await Setting.findOne({ key });
    // Return only the value to public consumers
    return res.status(200).json(s ? s.value : null);
  } catch (err) {
    console.error('getPublicSetting error', err);
    return res.status(500).json({ message: 'Server error' });
  }
};

exports.PUBLIC_SETTING_KEYS = PUBLIC_SETTING_KEYS;
