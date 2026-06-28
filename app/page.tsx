"use client";
import { useState, useRef, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface Message { role: "user" | "assistant"; content: string }

const SUGGESTIONS = [
  "What's in these images?",
  "Compare these images",
  "What text can you read?",
  "What's different between these?",
  "Describe the mood/style",
];

const toBase64 = (file: File): Promise<string> =>
  new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.readAsDataURL(file);
  });

export default function ImageChatAI() {
  const [images, setImages] = useState<string[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const addImages = useCallback(async (files: FileList | File[]) => {
    const arr = Array.from(files).slice(0, 5 - images.length);
    const b64s = await Promise.all(arr.map(toBase64));
    setImages((prev) => [...prev, ...b64s].slice(0, 5));
  }, [images.length]);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files.length) addImages(e.dataTransfer.files);
  }, [addImages]);

  const removeImage = (i: number) => setImages((prev) => prev.filter((_, idx) => idx !== i));

  const sendMessage = async (text: string) => {
    if (!text.trim() || !images.length || loading) return;
    setInput("");
    setLoading(true);
    const userMsg: Message = { role: "user", content: text };
    setMessages((prev) => [...prev, userMsg]);
    const safeHistory = messages.map((m) => ({ role: m.role, content: m.content }));

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: text, images, history: safeHistory }),
      });
      if (!res.body) throw new Error("No stream");
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let assistantText = "";
      setMessages((prev) => [...prev, { role: "assistant", content: "" }]);
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        assistantText += decoder.decode(value, { stream: true });
        setMessages((prev) => {
          const updated = [...prev];
          updated[updated.length - 1] = { role: "assistant", content: assistantText };
          return updated;
        });
      }
    } catch {
      setMessages((prev) => [...prev, { role: "assistant", content: "Something went wrong. Please try again." }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <nav className="bg-white border-b border-gray-200">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center gap-3">
          <span className="text-lg font-semibold text-gray-900">🖼 Image Chat AI</span>
          {images.length > 0 && (
            <Badge variant="secondary" className="ml-2">{images.length} / 5 images</Badge>
          )}
        </div>
      </nav>

      <div className="max-w-6xl mx-auto w-full px-4 py-6">
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900">Image Chat AI</h1>
          <p className="text-gray-500 mt-1">Upload images and ask questions about them</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Upload panel */}
          <div className="lg:col-span-1 space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Images</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={onDrop}
                  className={`border-2 border-dashed rounded-md p-6 text-center cursor-pointer transition-colors ${
                    dragging ? "border-blue-400 bg-blue-50" : "border-gray-300 hover:border-gray-400 hover:bg-gray-50"
                  } ${images.length >= 5 ? "opacity-40 pointer-events-none" : ""}`}
                >
                  <p className="text-sm font-medium text-gray-600">Drop images here</p>
                  <p className="text-xs text-gray-400 mt-1">or click to browse</p>
                  <p className="text-xs text-gray-300 mt-2">JPG · PNG · GIF · WEBP · Max 5</p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  multiple
                  className="hidden"
                  onChange={(e) => e.target.files && addImages(e.target.files)}
                />

                {images.length > 0 && (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      {images.map((src, i) => (
                        <div key={i} className="relative group rounded-md overflow-hidden border border-gray-200 aspect-square">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={src} alt={`Image ${i + 1}`} className="w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <button
                              onClick={(e) => { e.stopPropagation(); removeImage(i); }}
                              className="text-white text-xs bg-red-500 hover:bg-red-600 rounded-full w-6 h-6 flex items-center justify-center font-bold"
                            >
                              ×
                            </button>
                          </div>
                          <span className="absolute bottom-1 left-1 text-white text-xs font-bold bg-black/50 rounded px-1">{i + 1}</span>
                        </div>
                      ))}
                    </div>
                    <Button variant="ghost" size="sm" className="w-full text-gray-400 hover:text-red-500"
                      onClick={() => { setImages([]); setMessages([]); }}>
                      Clear all
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Chat panel */}
          <div className="lg:col-span-2">
            <Card className="flex flex-col" style={{ height: "70vh" }}>
              {images.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-center p-8">
                  <div>
                    <p className="text-sm font-medium text-gray-500 mb-1">Upload images to get started</p>
                    <p className="text-xs text-gray-400">Add up to 5 images on the left, then ask questions about them</p>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {messages.length === 0 && (
                      <div className="text-center py-6">
                        <p className="text-sm text-gray-400 mb-3">Ask anything about your {images.length} image{images.length > 1 ? "s" : ""}</p>
                        <div className="flex flex-wrap gap-2 justify-center">
                          {SUGGESTIONS.map((s) => (
                            <button key={s} onClick={() => sendMessage(s)}
                              className="text-xs text-gray-500 hover:text-gray-700 bg-gray-100 hover:bg-gray-200 px-3 py-1.5 rounded-full transition-colors border border-gray-200">
                              {s}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {messages.map((m, i) => (
                      <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                        <div className={`max-w-[80%] rounded-lg px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                          m.role === "user"
                            ? "bg-gray-100 text-gray-900"
                            : "bg-white border border-gray-200 text-gray-800"
                        }`}>
                          {m.content || <span className="text-gray-300 animate-pulse">●</span>}
                        </div>
                      </div>
                    ))}

                    {loading && messages[messages.length - 1]?.role === "user" && (
                      <div className="flex justify-start">
                        <div className="bg-white border border-gray-200 rounded-lg px-4 py-3">
                          <div className="flex gap-1 items-center h-4">
                            <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                            <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                            <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                          </div>
                        </div>
                      </div>
                    )}
                    <div ref={chatEndRef} />
                  </div>

                  <div className="border-t border-gray-100 p-3 flex gap-2">
                    <input
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && sendMessage(input)}
                      placeholder="Ask about your images..."
                      disabled={loading}
                      className="flex-1 border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <Button onClick={() => sendMessage(input)} disabled={loading || !input.trim()}>
                      {loading ? "..." : "Ask"}
                    </Button>
                  </div>
                </>
              )}
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
