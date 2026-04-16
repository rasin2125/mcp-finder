"use client";

import { useState, useRef } from "react";

interface McpRecommendation {
  id: string;
  name: string;
  category: string;
  match_reason_ko: string;
  install_code: string;
  setup_guide_ko: string;
  homepage_url: string;
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button
      onClick={handleCopy}
      className="ml-2 px-2 py-1 text-xs bg-gray-700 hover:bg-gray-600 text-gray-200 rounded transition-colors"
    >
      {copied ? "복사됨!" : "복사"}
    </button>
  );
}

function McpCard({ rec, index }: { rec: McpRecommendation; index: number }) {
  const [guideOpen, setGuideOpen] = useState(false);

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-3">
        <div>
          <span className="inline-block px-2 py-0.5 text-xs font-medium bg-blue-50 text-blue-600 rounded-full mb-2">
            {rec.category}
          </span>
          <h3 className="text-lg font-semibold text-gray-900">{rec.name}</h3>
        </div>
        <span className="text-2xl font-bold text-gray-200">0{index + 1}</span>
      </div>

      <p className="text-gray-600 text-sm mb-4 leading-relaxed">
        {rec.match_reason_ko}
      </p>

      <div className="mb-3">
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs font-medium text-gray-500">설치 명령어</span>
          <CopyButton text={rec.install_code} />
        </div>
        <div className="bg-gray-900 rounded-lg px-4 py-3 font-mono text-sm text-green-400 overflow-x-auto">
          {rec.install_code}
        </div>
      </div>

      <div className="border-t border-gray-100 pt-3">
        <button
          onClick={() => setGuideOpen(!guideOpen)}
          className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-700 font-medium"
        >
          <span>{guideOpen ? "▼" : "▶"}</span>
          Claude Desktop 설정 방법
        </button>
        {guideOpen && (
          <div className="mt-2 text-sm text-gray-600 bg-blue-50 rounded-lg p-3 leading-relaxed whitespace-pre-line">
            {rec.setup_guide_ko}
          </div>
        )}
      </div>

      <a
        href={rec.homepage_url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 mt-3 text-xs text-gray-400 hover:text-gray-600 transition-colors"
      >
        공식 문서 →
      </a>
    </div>
  );
}

export default function Home() {
  const [idea, setIdea] = useState("");
  const [loading, setLoading] = useState(false);
  const [recommendations, setRecommendations] = useState<McpRecommendation[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loadingText, setLoadingText] = useState("MCP를 찾고 있어요...");
  const abortRef = useRef<AbortController | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (idea.trim().length < 10) {
      setError("아이디어를 10자 이상 입력해주세요.");
      return;
    }

    if (abortRef.current) abortRef.current.abort();
    abortRef.current = new AbortController();

    setLoading(true);
    setError(null);
    setRecommendations([]);
    setLoadingText("MCP를 찾고 있어요...");

    try {
      const res = await fetch("/api/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idea }),
        signal: abortRef.current.signal,
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error ?? "오류가 발생했습니다. 다시 시도해주세요.");
        return;
      }

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      if (!reader) { setError("응답을 읽을 수 없습니다."); return; }

      let buffer = "";
      let dotCount = 0;
      const dotInterval = setInterval(() => {
        dotCount = (dotCount + 1) % 4;
        setLoadingText("MCP를 찾고 있어요" + ".".repeat(dotCount));
      }, 400);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const json = JSON.parse(line.slice(6));
            if (json.done && json.recommendations) {
              clearInterval(dotInterval);
              setRecommendations(json.recommendations);
            } else if (json.error) {
              clearInterval(dotInterval);
              setError(json.error);
            }
          } catch { /* partial chunk */ }
        }
      }
      clearInterval(dotInterval);
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") return;
      setError("네트워크 오류가 발생했습니다. 다시 시도해주세요.");
    } finally {
      setLoading(false);
    }
  };

  const examples = [
    "유튜브 영상 자막을 한국어로 번역하고 싶어요",
    "Gmail을 분석해서 중요한 메일을 요약해줬으면 해요",
    "GitHub 이슈를 자동으로 정리하고 싶어요",
    "회사 데이터베이스에서 원하는 정보를 쉽게 조회하고 싶어요",
  ];

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      <div className="max-w-3xl mx-auto px-4 py-16">
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 bg-blue-50 text-blue-600 px-3 py-1 rounded-full text-sm font-medium mb-4">
            <span>✦</span>
            <span>Claude MCP 추천 엔진</span>
          </div>
          <h1 className="text-4xl font-bold text-gray-900 mb-4 leading-tight">
            하고 싶은 걸 말하면
            <br />
            <span className="text-blue-600">MCP를 찾아드립니다</span>
          </h1>
          <p className="text-gray-500 text-lg">
            Claude에서 어떤 작업을 자동화하고 싶으세요?
            <br />
            아이디어를 한국어로 입력하면 딱 맞는 MCP를 추천해드립니다.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mb-8">
          <div className="relative">
            <textarea
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
              placeholder="예: 유튜브 영상 자막을 자동으로 번역하고 요약하고 싶어요"
              rows={4}
              maxLength={500}
              className="w-full px-4 py-4 text-gray-900 bg-white border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none resize-none text-base placeholder-gray-400 shadow-sm"
            />
            <div className="flex items-center justify-between mt-2">
              <span className="text-xs text-gray-400">{idea.length}/500</span>
              <button
                type="submit"
                disabled={loading || idea.trim().length < 10}
                className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors text-sm"
              >
                {loading ? loadingText : "MCP 찾기 →"}
              </button>
            </div>
          </div>
          {error && <p className="mt-2 text-sm text-red-500">{error}</p>}
        </form>

        {recommendations.length === 0 && !loading && (
          <div className="mb-10">
            <p className="text-xs text-gray-400 mb-3 font-medium">예시로 시작해보기</p>
            <div className="flex flex-wrap gap-2">
              {examples.map((ex) => (
                <button
                  key={ex}
                  onClick={() => setIdea(ex)}
                  className="px-3 py-1.5 text-xs bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-full transition-colors"
                >
                  {ex}
                </button>
              ))}
            </div>
          </div>
        )}

        {loading && (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white border border-gray-200 rounded-xl p-6 animate-pulse">
                <div className="h-3 bg-gray-200 rounded w-1/4 mb-3"></div>
                <div className="h-5 bg-gray-200 rounded w-1/2 mb-4"></div>
                <div className="h-3 bg-gray-200 rounded w-full mb-2"></div>
                <div className="h-3 bg-gray-200 rounded w-4/5"></div>
                <div className="h-10 bg-gray-100 rounded-lg mt-4"></div>
              </div>
            ))}
          </div>
        )}

        {recommendations.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-medium text-gray-500">추천 MCP {recommendations.length}개</h2>
              <button onClick={() => { setRecommendations([]); setIdea(""); }} className="text-xs text-gray-400 hover:text-gray-600">다시 검색</button>
            </div>
            <div className="space-y-4">
              {recommendations.map((rec, i) => <McpCard key={rec.id} rec={rec} index={i} />)}
            </div>
            <p className="mt-6 text-center text-xs text-gray-400">
              추천이 맞지 않나요?{" "}
              <button onClick={handleSubmit} className="text-blue-500 hover:underline">다시 추천받기</button>
            </p>
          </div>
        )}

        <div className="mt-16 text-center text-xs text-gray-400">
          <p>MCP(Model Context Protocol)는 Claude가 외부 도구와 연결하는 방식입니다.</p>
          <p className="mt-1">현재 50개의 MCP를 한국어로 제공합니다.</p>
        </div>
      </div>
    </main>
  );
}
