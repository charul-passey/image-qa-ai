import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

export async function POST(req: Request) {
  const { question, images, history } = await req.json();

  if (!question || !images?.length) {
    return new Response(JSON.stringify({ error: "Question and at least one image are required" }), { status: 400 });
  }

  const imageContent = images.map((dataUrl: string) => {
    const [meta, data] = dataUrl.split(",");
    const mediaType = (meta.match(/data:([^;]+)/)?.[1] || "image/jpeg") as
      | "image/jpeg"
      | "image/png"
      | "image/gif"
      | "image/webp";
    return {
      type: "image" as const,
      source: { type: "base64" as const, media_type: mediaType, data },
    };
  });

  const safeHistory = (history || []).filter(
    (m: { role: string; content: unknown }) =>
      typeof m.content === "string"
  );

  const stream = await client.messages.stream({
    model: "claude-sonnet-4-6",
    max_tokens: 1500,
    system: `You are a visual analysis assistant. The user has uploaded ${images.length} image(s). Analyze them carefully and answer questions about them. When referring to specific images, label them as "Image 1", "Image 2", etc. (in the order they were uploaded). Be detailed and accurate.`,
    messages: [
      ...safeHistory,
      {
        role: "user",
        content: [
          ...imageContent,
          { type: "text" as const, text: question },
        ],
      },
    ],
  });

  const readable = new ReadableStream({
    async start(controller) {
      for await (const chunk of stream) {
        if (
          chunk.type === "content_block_delta" &&
          chunk.delta.type === "text_delta"
        ) {
          controller.enqueue(new TextEncoder().encode(chunk.delta.text));
        }
      }
      controller.close();
    },
  });

  return new Response(readable, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
