const employeeRepository = require("../repositories/employee.repository");
const { supabase } = require("../config/supabase");
const { success, error } = require("../utils/response");

async function getAll(req, res, next) {
  try {
    const employees = await employeeRepository.findAll();
    return success(res, 200, employees);
  } catch (err) {
    next(err);
  }
}

/**
 * Creates the Supabase Auth user AND the corresponding employee row.
 * Only admins should be able to hit this route (enforced via roles middleware).
 */
async function create(req, res, next) {
  try {
    const { first_name, last_name, email, password, role } = req.body;
    if (!first_name || !last_name || !email || !password || !role) {
      return error(res, 400, "first_name, last_name, email, password and role are required");
    }

    const { data: authUser, error: authError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (authError) return error(res, 400, authError.message);

    const employee = await employeeRepository.create({
      first_name,
      last_name,
      email,
      role,
      auth_user_id: authUser.user.id,
    });

    return success(res, 201, { employee, auth_id: authUser.user.id }, "Employee created");
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const employee = await employeeRepository.update(req.params.id, req.body);
    return success(res, 200, employee, "Employee updated");
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    await employeeRepository.remove(req.params.id);
    return success(res, 200, null, "Employee deactivated");
  } catch (err) {
    next(err);
  }
}

module.exports = { getAll, create, update, remove };