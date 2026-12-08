import { SEED_AI_CHUNKS, SEED_AI_DOCUMENTS } from "@db/seed/rag-corpus";
import { buildDeterministicEmbedding1536, tokenizeNormalized } from "@/lib/db/vector-math";
import type { Locale, PedagogicalMode } from "@/types/platform";
import { offlineLiteraryAnswer, rankLiteraryChunks } from "./literary-search";

const documents = new Map(SEED_AI_DOCUMENTS.map((document) => [document.id, document]));
const corpus = SEED_AI_CHUNKS.map((chunk) => {
  const document = documents.get(chunk.document_id);
  const text = `${chunk.content_kz} ${chunk.content_ru} ${chunk.chapter_ref} ${chunk.keywords.join(" ")}`;
  return {
    ...chunk,
    doc_title: document?.title ?? "",
    doc_author: document?.author ?? "",
    embedding_json: JSON.stringify(buildDeterministicEmbedding1536(text)),
    keywords_norm: Array.from(new Set(tokenizeNormalized(text))).join(" ")
  };
});

export function visitorLiteraryAnswer(query: string, mode: PedagogicalMode, locale: Locale) {
  return offlineLiteraryAnswer(rankLiteraryChunks(corpus, query, 3), mode, locale);
}
