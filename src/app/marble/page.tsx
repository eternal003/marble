"use client";
import { useState, useCallback, useRef } from "react";
import Nav from "@/components/Nav";
import MarbleCanvas from "@/components/MarbleCanvas";

type Result = { name: string; item: string; rank: number };

export default function MarblePage() {
  const [names, setNames] = useState<string[]>([]);
  const [items, setItems] = useState<string[]>([]);
  const [nameInput, setNameInput] = useState("");
  const [itemInput, setItemInput] = useState("");
  const [isRunning, setIsRunning] = useState(false);
  const [results, setResults] = useState<Result[] | null>(null);
  const [key, setKey] = useState(0);
  const resultRef = useRef<HTMLDivElement>(null);

  const addName = () => {
    const v = nameInput.trim();
    if (!v) return;

    const rangeMatch = v.match(/^(\d+)\s*[~-]\s*(\d+)$/);
    if (rangeMatch) {
      const start = parseInt(rangeMatch[1], 10);
      const end = parseInt(rangeMatch[2], 10);
      const min = Math.min(start, end);
      const max = Math.max(start, end);

      const newNames = [];
      for (let i = min; i <= max; i++) {
        const str = i.toString();
        if (!names.includes(str)) newNames.push(str);
      }

      if (newNames.length > 0) setNames([...names, ...newNames]);
      setNameInput("");
      return;
    }

    if (!names.includes(v)) {
      setNames([...names, v]);
      setNameInput("");
    }
  };

  const addItem = () => {
    const v = itemInput.trim();
    if (!v) return;

    const rangeMatch = v.match(/^(\d+)\s*[~-]\s*(\d+)$/);
    if (rangeMatch) {
      const start = parseInt(rangeMatch[1], 10);
      const end = parseInt(rangeMatch[2], 10);
      const min = Math.min(start, end);
      const max = Math.max(start, end);

      const newItems = [];
      for (let i = min; i <= max; i++) {
        const str = i.toString();
        if (!items.includes(str)) newItems.push(str);
      }

      if (newItems.length > 0) setItems([...items, ...newItems]);
      setItemInput("");
      return;
    }

    if (!items.includes(v)) {
      setItems([...items, v]);
      setItemInput("");
    }
  };

  const handleResult = useCallback((res: Result[]) => {
    setResults(res);
    setIsRunning(false);
    setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth" }), 200);
  }, []);

  const startGame = () => {
    if (names.length < 2) return;
    if (items.length > 0 && names.length !== items.length) return;

    if (items.length === 0) {
      setItems(names.map((_, i) => `${i + 1}등`));
    }

    setResults(null); setIsRunning(true); setKey(k => k + 1);
  };

  const reset = () => { setResults(null); setIsRunning(false); setKey(k => k + 1); };
  const canStart = names.length >= 2 && (items.length === 0 || names.length === items.length);

  return (
    <main className="min-h-screen py-8 px-4">
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-6 animate-fade-in-up">
          <h1 className="text-4xl md:text-5xl font-bold gradient-text mb-3">마블 룰렛</h1>
        </div>
        <Nav />

        <div className="card p-6 md:p-8 mb-6 animate-fade-in-up" style={{ animationDelay: "0.1s" }}>
          <h2 className="text-lg font-semibold mb-1">참여자 입력</h2>
          <p className="text-gray-400 text-sm mb-4">각 참여자에게 구슬이 배정됩니다</p>
          <div className="flex gap-2 mb-3">
            <input className="input-field flex-1" value={nameInput} onChange={e => setNameInput(e.target.value)}
              onKeyDown={e => e.key === "Enter" && addName()} placeholder="이름 또는 범위 입력 (예: 1~45)" />
            <button onClick={addName} className="btn-primary px-5 py-2.5 text-sm shrink-0"><span>추가</span></button>
          </div>
          {names.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {names.map((v, i) => (
                <span key={i} className="tag-chip tag-name animate-bounce-in">{v}
                  <button className="remove-btn" onClick={() => setNames(names.filter((_, idx) => idx !== i))}>×</button>
                </span>
              ))}
            </div>
          )}

          <hr className="section-divider" />

          <h2 className="text-lg font-semibold mb-1">항목 입력 (선택)</h2>
          <p className="text-gray-400 text-sm mb-4">비워두면 1등, 2등... 순위가 자동 배정됩니다.</p>
          <div className="flex gap-2 mb-3">
            <input className="input-field flex-1" value={itemInput} onChange={e => setItemInput(e.target.value)}
              onKeyDown={e => e.key === "Enter" && addItem()} placeholder="항목 또는 범위 입력 (예: 1~10)" />
            <button onClick={addItem} className="btn-primary px-5 py-2.5 text-sm shrink-0"><span>추가</span></button>
          </div>
          {items.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {items.map((v, i) => (
                <span key={i} className="tag-chip tag-location animate-bounce-in">{v}
                  <button className="remove-btn" onClick={() => setItems(items.filter((_, idx) => idx !== i))}>×</button>
                </span>
              ))}
            </div>
          )}
          {names.length > 0 && items.length > 0 && names.length !== items.length && (
            <p className="text-amber-500 text-sm mt-3">참여자({names.length}명)와 항목({items.length}개)의 수가 다릅니다</p>
          )}
        </div>

        <div className="flex justify-center gap-4 mb-8 animate-fade-in-up" style={{ animationDelay: "0.2s" }}>
          <button onClick={startGame} disabled={!canStart || isRunning} className="btn-primary px-8 py-3.5 text-lg">
            <span>{isRunning ? "레이스 진행 중..." : "구슬 발사!"}</span>
          </button>
          {results && <button onClick={reset} className="btn-secondary px-6 py-3.5 text-lg">다시하기</button>}
        </div>

        {isRunning && (
          <div className="card p-4 md:p-6 mb-6 animate-fade-in overflow-hidden">
            <div className="marble-canvas-wrap">
              <MarbleCanvas key={key} names={names} items={items} onResult={handleResult} />
            </div>
          </div>
        )}

        {results && !isRunning && (
          <div ref={resultRef} className="card p-6 md:p-8 animate-fade-in-up">
            <h2 className="text-2xl font-bold gradient-text mb-6 text-center">레이스 결과</h2>
            <div className="grid gap-3">
              {results.map((r, i) => (
                <div key={i} className="result-card flex items-center justify-between animate-bounce-in" style={{ animationDelay: `${i * 0.12}s` }}>
                  <div className="flex items-center gap-3">
                    <span className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold text-white shrink-0 ${i === 0 ? "bg-gradient-to-br from-yellow-400 to-amber-500" :
                        i === 1 ? "bg-gradient-to-br from-gray-300 to-gray-400" :
                          i === 2 ? "bg-gradient-to-br from-amber-600 to-amber-700" :
                            "bg-gradient-to-br from-indigo-500 to-purple-500"
                      }`}>
                      {i + 1}
                    </span>
                    <span className="font-semibold text-lg">{r.name}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-gray-300">→</span>
                    <span className="tag-chip tag-location">{r.item}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <footer className="text-center text-gray-300 text-xs mt-12 pb-4">마블 룰렛 © {new Date().getFullYear()}</footer>
      </div>
    </main>
  );
}
