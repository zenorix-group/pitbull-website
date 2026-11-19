// permission: a string like 'products:add' or 'categories:edit'
const requirePermission = (permission) => {
  return async (req, res, next) => {
    try {
      const user = req.user;
      if (!user) return res.status(401).json({ error: "User not found" });
      if (!user.isActive) return res.status(403).json({ error: "Account is disabled" });

      // superAdmin bypasses permission checks
      if (user.role === "superAdmin") return next();

      if (!user.permissions || !Array.isArray(user.permissions)) {
        return res.status(403).json({ error: "Forbidden" });
      }

      const section = permission.split(":")[0];
      if (user.permissions.includes(permission) || user.permissions.includes(section)) {
        return next();
      }

      return res.status(403).json({ error: "Forbidden" });
    } catch (err) {
      return res.status(500).json({ error: "Permission check failed" });
    }
  };
};

module.exports = requirePermission;
