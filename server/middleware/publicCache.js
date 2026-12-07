// Lets Vercel's CDN keep a copy of public, non-personal GET responses (catalog, banners, settings…),
// so most visitors are answered from the edge instead of waiting for the function and the database.
// A cached copy is served for `seconds`; after that, the next visitor still gets it instantly while
// the CDN fetches a fresh one in the background. Admin changes therefore show up within about a minute.
// Only successful JSON responses are cached: errors and empty "temporarily unavailable" answers never are.
function publicCache(seconds = 60, staleSeconds = 600) {
  const value = `public, max-age=0, s-maxage=${seconds}, stale-while-revalidate=${staleSeconds}`;
  return (req, res, next) => {
    if (req.method !== "GET") return next();
    const json = res.json.bind(res);
    res.json = body => {
      if (res.statusCode === 200 && !res.getHeader("Cache-Control")) res.setHeader("Cache-Control", value);
      return json(body);
    };
    return next();
  };
}

module.exports = { publicCache };
