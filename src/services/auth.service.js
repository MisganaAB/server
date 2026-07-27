const { supabase } = require("../config/supabase");
const employeeRepository = require("../repositories/employee.repository");
const { AppError } = require("../middleware/errorHandler");

/**
 * Logs an employee in via Supabase Auth and returns the session
 * (access_token, refresh_token) plus their employee profile/role.
 */
async function login(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data?.session) {
    throw new AppError("Invalid email or password", 401);
  }

  let employee;
  try {
    employee = await employeeRepository.findByEmail(email);
  } catch (err) {
    console.error("findByEmail failed:", err); // <-- log the real reason
    throw new AppError("No employee record linked to this account", 403);
  }

  if (!employee.active) {
    throw new AppError("This account has been deactivated", 403);
  }

  return {
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
    expires_at: data.session.expires_at,
    employee: {
      id: employee.id,
      first_name: employee.first_name,
      last_name: employee.last_name,
      email: employee.email,
      role: employee.role,
    },
  };
}

async function logout(accessToken) {
  // Revokes the session server-side for this token.
  const { error } = await supabase.auth.admin.signOut(accessToken);
  if (error) throw new AppError("Failed to log out", 500);
  return true;
}

async function me(userId) {
  const employee = await employeeRepository.findById(userId);
  return {
    id: employee.id,
    first_name: employee.first_name,
    last_name: employee.last_name,
    email: employee.email,
    role: employee.role,
  };
}

module.exports = { login, logout, me };
