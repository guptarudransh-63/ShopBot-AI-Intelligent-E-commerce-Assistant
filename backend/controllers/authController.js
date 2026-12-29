const authService = require('../services/authService');
const { logAudit } = require('../utils/audit');
const { asyncHandler } = require('../utils/helpers');

const register = asyncHandler(async (req, res) => {
  const result = await authService.registerUser(req.body);
  await logAudit({
    req,
    actor: result.user._id,
    actorRole: result.user.role,
    action: 'USER_REGISTERED',
    resourceType: 'User',
    resourceId: result.user._id,
  });
  res.status(201).json({ success: true, data: result });
});

const login = asyncHandler(async (req, res) => {
  const result = await authService.loginUser(req.body);
  await logAudit({
    req,
    actor: result.user._id,
    actorRole: result.user.role,
    action: 'USER_LOGIN',
    resourceType: 'User',
    resourceId: result.user._id,
  });
  res.json({ success: true, data: result });
});

const me = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { user: req.user.toJSON() } });
});

const logout = asyncHandler(async (req, res) => {
  req.user.isOnline = false;
  req.user.lastSeenAt = new Date();
  await req.user.save();
  res.json({ success: true, data: { message: 'Logged out successfully' } });
});

const updateProfile = asyncHandler(async (req, res) => {
  const user = await authService.updateProfile(req.user._id, req.body);
  res.json({ success: true, data: { user: user.toJSON() } });
});

const addAddress = asyncHandler(async (req, res) => {
  const user = await authService.addAddress(req.user._id, req.body);
  res.status(201).json({ success: true, data: { user: user.toJSON() } });
});

const deleteAddress = asyncHandler(async (req, res) => {
  const user = await authService.removeAddress(req.user._id, req.params.addressId);
  res.json({ success: true, data: { user: user.toJSON() } });
});

module.exports = { register, login, me, logout, updateProfile, addAddress, deleteAddress };
