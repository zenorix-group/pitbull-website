const crypto = require("node:crypto");
const express = require("express");
const mongoose = require("mongoose");
const { settleRewards } = require("../../util/storeRewards");
const { sendRecoveryReminders } = require("../../util/cartRecovery");

// Vercel Cron sends `Authorization: Bearer ${CRON_SECRET}`. Without a secret
// configured the endpoints stay closed.
function authorizedCron(header, secret = process.env.CRON_SECRET) {
  if (typeof secret !== "string" || secret.length < 16 || typeof header !== "string") return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(header);
  return expected.length === received.length && crypto.timingSafeEqual(expected, received);
}

function cronJob(name, run) {
  return async (req, res) => {
    res.set("Cache-Control", "no-store");
    if (!authorizedCron(req.get("authorization"))) return res.status(401).json({ error: "Unauthorized" });
    if (mongoose.connection.readyState !== 1) return res.status(503).json({ error: "Database unavailable" });
    const started = Date.now();
    try {
      await run();
      return res.json({ ok: true, job: name, ms: Date.now() - started });
    } catch (error) {
      console.error(`Cron job ${name} failed:`, error.message);
      return res.status(500).json({ ok: false, job: name });
    }
  };
}

const runRewards = cronJob("rewards", settleRewards);
const runCartRecovery = cronJob("cart-recovery", sendRecoveryReminders);

const router = express.Router();
router.all("/rewards", runRewards);
router.all("/cart-recovery", runCartRecovery);

module.exports = { router, authorizedCron, runRewards, runCartRecovery };
