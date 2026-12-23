
import { QuizQuestion, QuizMode } from "@/types";
import { BaseQuizSource } from "./BaseQuizSource";
import { parsePCAPQuestions } from "@/lib/pcap-parser";
import { selectExamQuestionsAzureStyle } from "@/utils/quiz-helpers";

export class PCAPQuizSource extends BaseQuizSource {
  private url: string | undefined;

  constructor(url: string | undefined, categoryId: string = "pcap") {
    super("PCAP", 40, categoryId);
    this.url = url;
  }

  async fetchRemoteQuestions(): Promise<QuizQuestion[]> {
    if (!this.url) return [];
    
    // DB check handled by BaseQuizSource

    try {
        const response = await fetch(this.url, { next: { revalidate: 3600 } });
        if (!response.ok) throw new Error(`Failed: ${response.statusText}`);
        
        const text = await response.text();
        return parsePCAPQuestions(text);
    } catch (e) {
        console.error("PCAP Fetch Error:", e);
        return [];
    }
  }

  protected processQuestions(questions: QuizQuestion[], mode: QuizMode, countParam: string | number | null): QuizQuestion[] {
      if (mode === "exam") {
           let targetCount = this.defaultExamCount;
           if (countParam && countParam !== "all") {
               const p = typeof countParam === 'string' ? parseInt(countParam) : countParam;
               if (!isNaN(p) && p > 0) targetCount = p;
           }
           
           return selectExamQuestionsAzureStyle(questions, targetCount);
      }
      return super.processQuestions(questions, mode, countParam);
  }
}
