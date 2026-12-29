const { User } = require('../models');
const { signAccessToken } = require('../utils/jwt');
const { ConflictError, UnauthorizedError, ForbiddenError, NotFoundError } = require('../utils/errors');

async function registerUser({ name, email, password, phone }) {
  const normalizedEmail = email.toLowerCase().trim();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new ConflictError('An account with this email already exists');
  }

  const passwordHash = await User.hashPassword(password);
  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
    phone: phone || '',
    role: 'customer', // Public registration always assigns lowest privilege
  });

  const token = signAccessToken(user);
  return { user: user.toJSON(), token };
}

async function loginUser({ email, password }) {
  const normalizedEmail = email.toLowerCase().trim();
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

  if (!user) {
    throw new UnauthorizedError('Invalid email or password');
  }
  if (!user.isActive) {
    throw new ForbiddenError('Account has been deactivated. Please contact support.');
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new UnauthorizedError('Invalid email or password');
  }

  user.lastSeenAt = new Date();
  await user.save();

  const token = signAccessToken(user);
  return { user: user.toJSON(), token };
}

async function updateProfile(userId, updates) {
  const allowed = {};
  if (updates.name !== undefined) allowed.name = updates.name.trim();
  if (updates.phone !== undefined) allowed.phone = updates.phone.trim();
  if (updates.preferences !== undefined) {
    allowed.preferences = updates.preferences;
  }

  const user = await User.findByIdAndUpdate(userId, { $set: allowed }, { new: true, runValidators: true });
  if (!user) throw new NotFoundError('User not found');
  return user;
}

async function addAddress(userId, address) {
  const user = await User.findById(userId);
  if (!user) throw new NotFoundError('User not found');

  if (address.isDefault || user.savedAddresses.length === 0) {
    user.savedAddresses.forEach((a) => {
      a.isDefault = false;
    });
    address.isDefault = true;
  }

  user.savedAddresses.push(address);
  await user.save();
  return user;
}

async function removeAddress(userId, addressId) {
  const user = await User.findById(userId);
  if (!user) throw new NotFoundError('User not found');

  user.savedAddresses = user.savedAddresses.filter((a) => String(a._id) !== String(addressId));
  if (user.savedAddresses.length > 0 && !user.savedAddresses.some((a) => a.isDefault)) {
    user.savedAddresses[0].isDefault = true;
  }
  await user.save();
  return user;
}

module.exports = {
  registerUser,
  loginUser,
  updateProfile,
  addAddress,
  removeAddress,
};
