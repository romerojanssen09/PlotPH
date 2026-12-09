import { neon } from "@neondatabase/serverless";

const sql = neon(process.env.DATABASE_URL);
const authBase = process.env.NEON_AUTH_BASE_URL;

async function main() {
  // 1. Promote existing user romerojanssen052501@gmail.com to admin
  const promoted = await sql.query(
    `UPDATE user_profiles SET role = 'admin', updated_at = now() WHERE email = $1 RETURNING user_id, email, role`,
    ["romerojanssen052501@gmail.com"]
  );
  console.log("Promoted existing user:", promoted);

  // 2. Create dedicated admin@plotph.ph account via Neon Auth if missing
  const existingAdmin = await sql.query(
    `SELECT user_id, email, role FROM user_profiles WHERE email = $1`,
    ["admin@plotph.ph"]
  );

  if (existingAdmin.length === 0 && authBase) {
    const res = await fetch(`${authBase}/sign-up/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "http://localhost:3000" },
      body: JSON.stringify({
        name: "PlotPH Admin",
        email: "admin@plotph.ph",
        password: "PlotPHAdmin2026!",
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.user?.id) {
      await sql.query(
        `INSERT INTO user_profiles (user_id, display_name, email, role, privacy_consent_at, terms_consent_at)
         VALUES ($1, $2, $3, 'admin', now(), now())
         ON CONFLICT (user_id) DO UPDATE SET role = 'admin'`,
        [data.user.id, "PlotPH Admin", "admin@plotph.ph"]
      );
      console.log("Created dedicated admin account: admin@plotph.ph");
    } else {
      console.log("Dedicated admin sign-up response:", res.status, data);
    }
  } else {
    console.log("Dedicated admin already exists:", existingAdmin);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
