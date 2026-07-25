const { supabase } = require("../config/supabase");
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
      return errorResponse(res, 401, "Missing or invalid Authorization header");
    }

    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data?.user) {
      return errorResponse(res, 401, "Invalid or expired token");
    }

    // Pull the matching employee row so we know their role in this system.
    const { data: employee, error: empError } = await supabase
      .from("employees")
      .select("*")
      .eq("email", data.user.email)
      .single();

    if (empError || !employee || !employee.active) {
      return errorResponse(res, 403, "No active employee record for this account");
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