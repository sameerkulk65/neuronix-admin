const router = require('express').Router();
const { requireAuth } = require('../middleware/auth');

router.use('/auth', require('./auth'));
router.use(requireAuth);
router.use('/documents', require('./documents'));
router.use('/templates', require('./templates'));
router.use('/company', require('./company'));
router.use('/projects', require('./projects'));
router.use('/backup', require('./backup'));
router.use('/', require('./misc'));

module.exports = router;
