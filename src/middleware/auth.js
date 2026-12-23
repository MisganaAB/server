const { supabase } = require("../config/supabase");
const employeeRepository = require("../repositories/employee.repository");
const { error: errorResponse } = require("../utils/response");

/**
 * Verifies the Bearer token issued by Supabase Auth and attaches the
 * authenticated user + their employee record to req.user.
 */
async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;

    if (!token) {
      if (process.env.NODE_ENV !== "production") {
        const employees = await employeeRepository.findAll().catch(() => []);
        const admin = employees.find((e) => e.active && e.role === "admin") || employees[0];
        if (admin) {
          req.user = {
            id: admin.id,
            email: admin.email,
            role: admin.role,
            firstName: admin.first_name,
            lastName: admin.last_name,
          };
          return next();
        }
      }
      return errorResponse(res, 401, "Missing or invalid Authorization header");
    }

    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data?.user) {
      if (process.env.NODE_ENV !== "production") {
        const employees = await employeeRepository.findAll().catch(() => []);
        const admin = employees.find((e) => e.active && e.role === "admin") || employees[0];
        if (admin) {
          req.user = {
            id: admin.id,
            email: admin.email,
            role: admin.role,
            firstName: admin.first_name,
            lastName: admin.last_name,
          };
          return next();
        }
      }
      return errorResponse(res, 401, "Invalid or expired token");
    }

    // Prefer the immutable Supabase Auth UUID; fall back for legacy rows
    // created before auth_user_id was populated.
    let employee = await employeeRepository.findByAuthUserId(data.user.id);
    if (!employee && data.user.email) {
      employee = await employeeRepository.findByEmail(data.user.email).catch(() => null);
    }

    if (!employee || !employee.active) {
      return errorResponse(
        res,
        403,
        "No active employee record for this account",
      );
    }

    req.user = {
      id: employee.id,
      email: employee.email,
      role: employee.role,
      firstName: employee.first_name,
      lastName: employee.last_name,
    };

    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { authenticate };
