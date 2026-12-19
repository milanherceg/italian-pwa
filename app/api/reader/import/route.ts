import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import * as z from "zod";
import {
  GEMINI_MODELS,
  generateStructured,
  type GeminiMultimodalInputPart,
} from "@/lib/gemini";
import {
  computeStoryWordCount,
  normalizeAndValidateStory,
  StorySchema,
} from "@/lib/schemas/story";
import { createClient } from "@/lib/supabase/server";
import { CEFR_LEVELS, type CefrLevel } from "@/lib/types";

export const maxDuration = 60;

const ImportJsonSchema = z.object({
  text: z.string().trim().min(10, "Unesi barem kratku rečenicu ili odlomak.").max(12000),
  targetLevel: z.enum(CEFR_LEVELS),
  title: z.string().trim().max(120).optional(),
});

const IMPORT_SYSTEM_INSTRUCTION = `You are an expert Italian language editor and graded-reader author for adult Croatian speakers.

Your task is to turn user-provided text or a photographed page/sign/menu/article into an interactive Italian graded-reader story JSON matching the provided schema.

Strict rules:
1. If an image is provided, perform accurate OCR to extract all readable text.
2. Detect the source language:
   - If the source text is NOT Italian (for example Croatian, English, German, French, etc.), translate and naturally adapt it into authentic, idiomatic Italian matched strictly to the requested CEFR level.
   - If the source text is ALREADY Italian, preserve the original Italian text faithfully (fixing only obvious OCR typos or broken line-wraps).
3. Segment the Italian text cleanly into sequential sentences[] (0-based index). Write every 'sentences[].englishTranslation' translation slot in natural, concise adult Croatian.
4. For EVERY sentence, populate tokens[] generously (4 to 9 content words per sentence). Each token.surface MUST appear verbatim as a substring inside sentence.italian, and token.lemma MUST be the lowercase dictionary base form without leading articles. Write 'tokens[].contextualMeaning' and 'tokens[].grammarNote' in natural, concise adult Croatian.
5. Write 'topicTag' and all 2 to 3 comprehensionQuestions[] ('question', 'options', 'explanationEnglish') in natural, concise adult Croatian.`;

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Niste prijavljeni." }, { status: 401 });
    }

    const contentType = request.headers.get("content-type") ?? "";
    let textInput = "";
    let targetLevel: CefrLevel = "A2";
    let customTitle = "";
    let imageBase64: string | null = null;
    let imageMimeType = "image/jpeg";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const rawLevel = String(formData.get("targetLevel") ?? "A2");
      const parsedLevel = z.enum(CEFR_LEVELS).safeParse(rawLevel);
      if (!parsedLevel.success) {
        return NextResponse.json(
          { error: "Neispravna ciljna CEFR razina." },
          { status: 400 }
        );
      }
      targetLevel = parsedLevel.data;
      customTitle = String(formData.get("title") ?? "").trim();
      textInput = String(formData.get("text") ?? "").trim();

      const imageFile = formData.get("image");
      if (imageFile instanceof File && imageFile.size > 0) {
        if (imageFile.size > 6 * 1024 * 1024) {
          return NextResponse.json(
            { error: "Slika je prevelika čak i nakon sažimanja (maks. 6 MB)." },
            { status: 400 }
          );
        }
        const arrayBuffer = await imageFile.arrayBuffer();
        imageBase64 = Buffer.from(arrayBuffer).toString("base64");
        imageMimeType = imageFile.type || "image/jpeg";
      }

      if (!imageBase64 && textInput.length < 10) {
        return NextResponse.json(
          { error: "Priloži sliku ili unesi najmanje 10 znakova teksta." },
          { status: 400 }
        );
      }
    } else {
      const rawBody: unknown = await request.json();
      const parsed = ImportJsonSchema.safeParse(rawBody);
      if (!parsed.success) {
        return NextResponse.json(
          {
            error:
              parsed.error.issues[0]?.message ?? "Neispravni podaci za uvoz.",
          },
          { status: 400 }
        );
      }
      textInput = parsed.data.text;
      targetLevel = parsed.data.targetLevel;
      customTitle = parsed.data.title ?? "";
    }

    const newStoryId = `IMP.${randomUUID().slice(0, 8).toUpperCase()}`;
    const topicTag = imageBase64 ? "Uvoz fotografijom" : "Uvezeni tekst";

    const promptText = `Create a graded-reader story JSON with these exact identifiers:
- storyId: "${newStoryId}"
- cefrLevel: "${targetLevel}"
- topicTag: "${topicTag}"
- register: "neutral"
${customTitle ? `- title: "${customTitle}"` : "- title: Create a concise, natural Italian title reflecting the content."}

Target CEFR level for adaptation (if source is non-Italian): ${targetLevel}.
${
  imageBase64
    ? "Extract the text from the attached image, detect its language, and process it according to the system rules."
    : ""
}
${
  textInput
    ? `\nSource text:\n"""\n${textInput}\n"""`
    : ""
}

Include 2 to 3 comprehensionQuestions[].`;

    const promptInput: string | GeminiMultimodalInputPart[] = imageBase64
      ? [
          { type: "text", text: promptText },
          {
            type: "image",
            data: imageBase64,
            mime_type: imageMimeType,
          },
        ]
      : promptText;

    const { data: rawStory } = await generateStructured({
      model: GEMINI_MODELS.DEFAULT,
      thinkingLevel: "low",
      store: false,
      systemInstruction: IMPORT_SYSTEM_INSTRUCTION,
      prompt: promptInput,
      schema: StorySchema,
    });

    rawStory.storyId = newStoryId;
    rawStory.cefrLevel = targetLevel;
    rawStory.topicTag = topicTag;
    if (customTitle) {
      rawStory.title = customTitle;
    }

    const { story, wordCount } = normalizeAndValidateStory(rawStory, {
      storyId: newStoryId,
      cefrLevel: targetLevel,
      minSentences: 1,
      minQuestions: 1,
    });

    const finalWordCount = computeStoryWordCount(story) || wordCount;

    const { error: insertError } = await supabase.from("stories").insert({
      id: newStoryId,
      user_id: user.id,
      cefr_level: targetLevel,
      title: story.title,
      topic_tag: topicTag,
      register: story.register,
      word_count: finalWordCount,
      source_type: "imported",
      cover_image: "/images/stories/imported.svg",
      content: story,
    });

    if (insertError) {
      throw new Error(`Nije moguće spremiti uvezenu priču: ${insertError.message}`);
    }

    return NextResponse.json({
      storyId: newStoryId,
      title: story.title,
      cefrLevel: targetLevel,
      wordCount: finalWordCount,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Uvoz sadržaja u čitač nije uspio.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
