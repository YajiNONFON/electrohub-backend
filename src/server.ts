import { createApp } from "./app.js";
import { env, required } from "./config/env.js";
import { createAuthRepository } from "./domain/auth/auth.repository.js";
import { createSupabaseVerifier } from "./domain/auth/supabase-verifier.js";
import { createDatabase } from "./shared/database.js";

const app = createApp({
  authRepository: createAuthRepository(createDatabase(required("DATABASE_URL"))),
  verifyToken: createSupabaseVerifier(required("SUPABASE_URL"), required("SUPABASE_PUBLISHABLE_KEY")),
});

app.listen(env.PORT, () => console.log(`API listening on port ${env.PORT}`));
