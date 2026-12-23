import { QuizQuestion } from "@/types";
import { createAdminClient } from "@/utils/supabase/admin";
import { quizRepository } from "@/lib/db/quiz-repository";

export class QuizFetcher {
  /**
   * Fetches questions from Supabase database via service role so raw quiz banks stay private.
   */
  static async fetchQuestionsFromDB(category: string): Promise<QuizQuestion[] | null> {
    const supabase = createAdminClient();
    try {
      const data = await quizRepository.fetchQuestions(supabase, category);
      if (!data) return null;
      return data.questions as QuizQuestion[];
    } catch (e) {
      console.warn(`⚠️ [QuizFetcher] DB fetch failed for ${category}:`, e);
      return null;
    }
  }
}
