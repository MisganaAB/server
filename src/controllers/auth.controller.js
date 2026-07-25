const authService = require("../services/auth.service");
const { success, error } = require("../utils/response");

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return error(res, 400, "email and password are required");
    }
    const result = await authService.login(email, password);
    return success(res, 200, result, "Logged in successfully");
  } catch (err) {
    next(err);
  }
}

async function logout(req, res, next) {
  try {
    const token = (req.headers.authorization || "").replace("Bearer ", "");
    await authService.logout(token);
    return success(res, 200, null, "Logged out successfully");
  } catch (err) {
    next(err);
  }
}

async function me(req, res, next) {
  try {
    const profile = await authService.me(req.user.id);
    return success(res, 200, profile);
  } catch (err) {
    next(err);
  }
}

module.exports = { login, logout, me };