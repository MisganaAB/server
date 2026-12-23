require("dotenv").config();
const { supabase } = require("../src/config/supabase");

async function seed() {
  const { data: authUser, error: authError } =
    await supabase.auth.admin.createUser({
      email: "admin@yahoo.com",
      password: "ChangeMe123!",
      email_confirm: true, // skips email verification for staff accounts
    });
  if (authError) {
    console.error(authError);
    process.exit(1);
  }

  const { data, error } = await supabase
    .from("employees")
    .insert({
      first_name: "Admin",
      last_name: "User",
      email: "admin@yahoo.com",
      role: "admin",
      active: true,
      auth_user_id: authUser.user.id,
    })
    .select();

  if (error) {
    console.error(error);
    process.exit(1);
  }
  console.log("Seeded admin:", data);
  process.exit(0);
}
seed();
