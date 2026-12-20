#!/usr/bin/env node
// Static check of supabase/migrations/ that needs no database. Run in DB CI
// before Supabase starts (see .github/workflows/db.yml and docs/MIGRATIONS.md).
//
// The Supabase CLI keys each migration by the 14-digit timestamp at the start
// of its filename, and that is what production records in
// supabase_migrations.schema_migrations. A malformed name is skipped silently
// by the CLI, and two files with the same version collide, so both are
// caught here.

import { readdirSync } from "node:fs";
import { dirname, join, extname } from "node:path";
import { fileURLToPath } from "node:url";

const migrationsDir = join(dirname(fileURLToPath(import.meta.url)), "..", "supabase", "migrations");

/**
 * Check migration filenames and return a list of human-readable problems
 * (an empty array means everything is fine).
 *
 * @param {string[]} filenames  every entry in supabase/migrations/, unsorted
 * @returns {string[]}
 */
export function findMigrationProblems(filenames) {
  const problems = [];
  const versionToFilename = new Map();

  for (const file of filenames) {
    const fileExt = extname(file);
    if (fileExt !== ".sql") {
      problems.push(`File Error: ${file} is not a .sql file!`);
      continue;
    }

    if (/\s/.test(file)) {
      problems.push(`Name Error: ${file} contains a space!`);
      continue;
    }

    const migrationRegex = /^(\d{14})_[a-z0-9_]+\.sql$/;
    const migrationMatch = file.match(migrationRegex);
    if (!migrationMatch) {
      problems.push(`Malformed Error: ${file} is malformed. Must match <14 digits>_<snake_case>.sql!`);
      continue;
    }

    const migrationVersion = migrationMatch[1];
    if (versionToFilename.has(migrationVersion)) {
      problems.push(`Version Error: ${file} version ${migrationVersion} already exists on ${versionToFilename.get(migrationVersion)}!`);
      continue;
    }
    versionToFilename.set(migrationVersion, file);
  }

  return problems;
}

// Only run the check when executed directly, so the function can be imported.
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const problems = findMigrationProblems(readdirSync(migrationsDir));
  if (problems.length > 0) {
    console.error(`supabase/migrations has ${problems.length} problem(s):`);
    for (const problem of problems) console.error(`  - ${problem}`);
    console.error("See docs/MIGRATIONS.md.");
    process.exit(1);
  }
  console.log("supabase/migrations: all filenames OK.");
}
