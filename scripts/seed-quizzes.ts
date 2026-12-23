import fs from "fs";
import path from "path";
import dotenv from "dotenv";
import { detectAndParse } from "@/lib/parsers";
import { parsePCAPQuestions } from "@/lib/pcap-parser";
import { quizRepository } from "@/lib/db/quiz-repository";
import type { QuizCategoryId } from "@/lib/quiz-registry";
import { createAdminClient } from "@/utils/supabase/admin";
import type { QuizQuestion } from "@/types";

export const QUIZ_BACKUP_FILES: Record<QuizCategoryId, string> = {
  aws: "aws_questions_verified.json",
  azure: "azure_final.json",
  salesforce: "salesforce-agentforce-specialist1.json",
  mongodb: "mongodb1.json",
  pcap: "pcap1.json",
  oracle: "oracle.json",
};

/**
 * Parses a local quiz backup file using the exact runtime parser for its category.
 */
export function loadLocalQuizQuestions(category: QuizCategoryId, filePath: string): QuizQuestion[] {
  const rawText = fs.readFileSync(filePath, "utf8");
  const questions =
    category === "pcap"
      ? parsePCAPQuestions(rawText)
      : detectAndParse(JSON.parse(rawText));

  if (!questions.length) {
    throw new Error(`Parsed 0 valid questions from ${filePath} (${category})`);
  }

  return questions;
}

export interface SeedResult {
  category: QuizCategoryId;
  file: string;
  count: number;
}

/**
 * Reads all 6 quiz files from `backupDir` and optionally upserts them into Supabase `quizzes`.
 */
export async function seedQuizzesFromDir(options: {
  backupDir?: string;
  dryRun?: boolean;
} = {}): Promise<SeedResult[]> {
  const backupDir = path.resolve(process.cwd(), options.backupDir || "azure_quizzes_backup");
  const results: SeedResult[] = [];

  if (!options.dryRun) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key || key.length < 20) {
      throw new Error(
        "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local/.env."
      );
    }
  }

  const adminDb = options.dryRun ? null : createAdminClient();

  for (const [category, filename] of Object.entries(QUIZ_BACKUP_FILES) as [QuizCategoryId, string][]) {
    const filePath = path.join(backupDir, filename);
    if (!fs.existsSync(filePath)) {
      throw new Error(`Missing backup file for '${category}': ${filePath}`);
    }

    const questions = loadLocalQuizQuestions(category, filePath);

    if (adminDb) {
      await quizRepository.upsertQuiz(adminDb, category, questions);
    }

    results.push({ category, file: filename, count: questions.length });
  }

  return results;
}

function loadEnvFile() {
  const envLocalPath = path.resolve(process.cwd(), ".env.local");
  if (fs.existsSync(envLocalPath)) {
    dotenv.config({ path: envLocalPath });
  } else {
    dotenv.config();
  }
}

export async function runCli(argv: string[] = process.argv) {
  loadEnvFile();
  const dryRun = argv.includes("--dry-run");
  const dirArg = argv.find((arg) => arg.startsWith("--dir="))?.slice(6);

  try {
    const results = await seedQuizzesFromDir({ backupDir: dirArg, dryRun });
    console.log(dryRun ? "Dry-run quiz parse succeeded:" : "Seeded quizzes into Supabase:");
    for (const r of results) {
      console.log(`  - ${r.category}: ${r.count} questions (${r.file})`);
    }
  } catch (err) {
    console.error("Failed to seed quizzes:", err instanceof Error ? err.message : err);
    process.exit(1);
  }
}

if (
  typeof process !== "undefined" &&
  !process.env.VITEST &&
  process.argv.some((arg) => arg.includes("seed-quizzes.ts"))
) {
  void runCli();
}
