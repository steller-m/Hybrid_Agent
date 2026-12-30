const express = require("express");
const { contactLimiter } = require("../middleware/rateLimit");
const validate = require("../middleware/validate");
const { contactSchema } = require("../utils/validators");
const { submit } = require("../controllers/contactController");

const router = express.Router();
router.post("/", contactLimiter, validate(contactSchema), submit);

module.exports = router;
