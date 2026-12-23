import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearQuizCache } from "@/lib/quiz-cache";
import { getAllCategories } from "@/lib/quiz-registry";
import { QuizFetcher } from "@/lib/quiz-fetcher";
import { parsePCAPQuestions } from "@/lib/pcap-parser";
import { QuizFactory } from "./QuizFactory";

describe("QuizFactory & BaseQuizSource categoryId lookup", () => {
  beforeEach(() => {
    clearQuizCache();
    vi.restoreAllMocks();
  });

  it("queries Supabase using registry category ID rather than display name", async () => {
    const mockQuestions = [
      { id: 1, type: "mcq" as const, question: "Q?", options: ["A", "B"], answer: "A" },
    ];
    const spy = vi
      .spyOn(QuizFetcher, "fetchQuestionsFromDB")
      .mockResolvedValue(mockQuestions);

    for (const cat of getAllCategories()) {
      const source = QuizFactory.getSource(cat.id);
      const questions = await source.fetchRawQuestions();
      expect(questions).toEqual(mockQuestions);
      expect(spy).toHaveBeenCalledWith(cat.id);
    }
  });
});

describe("parsePCAPQuestions", () => {
  it("strips [cite_start] markers and normalizes single/multiple PCAP batches", () => {
    const raw = JSON.stringify({
      batchId: 1,
      questions: [
        {
          id: 1,
          type: "single",
          question: "Output?",
          options: { B: "2", A: "1" },
          correctAnswer: ["B"],
          explanation: "Valid [cite: 10]",
        },
        {
          id: 2,
          type: "multiple",
          question: "Pick two",
          options: { A: "x", B: "y", C: "z" },
          correctAnswer: ["A", "C"],
        },
      ],
    }).replace('"explanation"', '[cite_start]"explanation"');

    const parsed = parsePCAPQuestions(raw);
    expect(parsed).toHaveLength(2);
    expect(parsed[0]).toMatchObject({
      id: "1-1",
      type: "mcq",
      options: ["1", "2"],
      answer: "2",
      explanation: "Valid",
    });
    expect(parsed[1]).toMatchObject({
      id: "1-2",
      type: "MSQ",
      answer: ["x", "z"],
    });
  });
});
