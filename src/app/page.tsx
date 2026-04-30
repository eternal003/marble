"use client";
import { useState, useCallback, useRef } from "react";
import LadderCanvas from "@/components/LadderCanvas";
import Nav from "@/components/Nav";

type PrevAssignment = { name: string; item: string };
type LadderData = { bridges: boolean[][]; mapping: number[] };

export default function Home() {
  const [names, setNames] = useState<string[]>([]);
  const [items, setItems] = useState<string[]>([]);
  const [nameInput, setNameInput] = useState("");
  const [itemInput, setItemInput] = useState("");
  const [prevAssignments, setPrevAssignments] = useState<PrevAssignment[]>([]);
  const [prevName, setPrevName] = useState("");
  const [prevItem, setPrevItem] = useState("");
  const [usePrevFilter, setUsePrevFilter] = useState(false);
  const [results, setResults] = useState<{ name: string; item: string }[] | null>(null);
  const [isAnimating, setIsAnimating] = useState(false);
  const [ladderData, setLadderData] = useState<LadderData | null>(null);
  const [animationDone, setAnimationDone] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);

  const addName = () => {
    const v = nameInput.trim();
    if (v && !names.includes(v)) { setNames([...names, v]); setNameInput(""); }
  };
  const addItem = () => {
    const v = itemInput.trim();
    if (v && !items.includes(v)) { setItems([...items, v]); setItemInput(""); }
  };
  const addPrev = () => {
    if (prevName && prevItem && !prevAssignments.some(p => p.name === prevName && p.item === prevItem)) {
      setPrevAssignments([...prevAssignments, { name: prevName, item: prevItem }]);
      setPrevName(""); setPrevItem("");
    }
  };

  const generateLadder = useCallback((n: number): LadderData => {
    const rows = Math.max(10, n * 4);
    const bridges: boolean[][] = [];
    for (let r = 0; r < rows; r++) {
      const row: boolean[] = [];
      for (let c = 0; c < n - 1; c++) {
        row.push(Math.random() < 0.35 && (c === 0 || !row[c - 1]));
      }
      bridges.push(row);
    }
    const mapping: number[] = [];
    for (let start = 0; start < n; start++) {
      let pos = start;
      for (let r = 0; r < rows; r++) {
        if (pos < n - 1 && bridges[r][pos]) pos++;
        else if (pos > 0 && bridges[r][pos - 1]) pos--;
      }
      mapping.push(pos);
    }
    return { bridges, mapping };
  }, []);

  const isValidMapping = useCallback((mapping: number[], nameList: string[], itemList: string[], prev: PrevAssignment[]) => {
    if (!usePrevFilter || prev.length === 0) return true;
    for (let i = 0; i < mapping.length; i++) {
      if (prev.some(p => p.name === nameList[i] && p.item === itemList[mapping[i]])) return false;
    }
    return true;
  }, [usePrevFilter]);

  const handleAnimationDone = useCallback((mapping: number[]) => {
    setAnimationDone(true);
    const res = names.map((name, i) => ({ name, item: items[mapping[i]] }));
    setResults(res);
    setIsAnimating(false);
    setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth" }), 200);
  }, [names, items]);

  const startGame = () => {
    if (names.length < 2 || names.length !== items.length) return;
    setResults(null);
    setAnimationDone(false);
    setIsAnimating(true);
    const n = names.length;
    let ladder = generateLadder(n);
    let attempts = 0;
    const filteredPrev = prevAssignments.filter(p => names.includes(p.name) && items.includes(p.item));
    while (!isValidMapping(ladder.mapping, names, items, filteredPrev) && attempts < 500) {
      ladder = generateLadder(n);
      attempts++;
    }
    setLadderData(ladder);
  };

  const reset = () => {
    setResults(null); setLadderData(null); setIsAnimating(false); setAnimationDone(false);
  };

  const canStart = names.length >= 2 && names.length === items.length;

  return (
    <main className="min-h-screen py-8 px-4">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="text-center mb-6 animate-fade-in-up">
          <h1 className="text-4xl md:text-5xl font-bold gradient-text mb-3">사다리타기</h1>
          <p className="text-gray-400 text-lg">사다리타기로 공정하게 랜덤 배정합니다</p>
        </div>

        <Nav />

        {/* Input Section */}
        <div className="card p-6 md:p-8 mb-6 animate-fade-in-up" style={{ animationDelay: "0.1s" }}>
          <Section title="참여자 입력" desc="참여할 사람들의 이름을 추가하세요">
            <InputRow value={nameInput} onChange={setNameInput} onAdd={addName} placeholder="이름 입력 (예: 홍길동)" />
            <TagList items={names} type="name" onRemove={(i) => setNames(names.filter((_, idx) => idx !== i))} />
          </Section>

          <hr className="section-divider" />

          <Section title="항목 입력" desc="배정할 항목을 추가하세요 (참여자 수와 동일)">
            <InputRow value={itemInput} onChange={setItemInput} onAdd={addItem} placeholder="항목 입력 (예: A, B, C...)" />
            <TagList items={items} type="location" onRemove={(i) => setItems(items.filter((_, idx) => idx !== i))} />
            {names.length > 0 && items.length > 0 && names.length !== items.length && (
              <p className="text-amber-500 text-sm mt-2">참여자({names.length}명)와 항목({items.length}개)의 수가 다릅니다</p>
            )}
          </Section>

          <hr className="section-divider" />

          <Section title="이전 배정 제외 (선택)" desc="이전과 같은 결과가 나오지 않도록 제외합니다">
            <label className="flex items-center gap-3 mb-4 cursor-pointer select-none">
              <input type="checkbox" className="custom-checkbox" checked={usePrevFilter} onChange={(e) => setUsePrevFilter(e.target.checked)} />
              <span className="text-sm text-gray-500">이전 배정 제외 활성화</span>
            </label>
            {usePrevFilter && (
              <div className="animate-slide-down">
                <div className="flex flex-col sm:flex-row gap-2 mb-3">
                  <select className="input-field flex-1" value={prevName} onChange={(e) => setPrevName(e.target.value)}>
                    <option value="">참여자 선택</option>
                    {names.map(n => <option key={n} value={n}>{n}</option>)}
                  </select>
                  <select className="input-field flex-1" value={prevItem} onChange={(e) => setPrevItem(e.target.value)}>
                    <option value="">항목 선택</option>
                    {items.map(l => <option key={l} value={l}>{l}</option>)}
                  </select>
                  <button onClick={addPrev} className="btn-primary px-5 py-2.5 text-sm shrink-0" disabled={!prevName || !prevItem}>
                    <span>추가</span>
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {prevAssignments.map((p, i) => (
                    <span key={i} className="tag-chip tag-prev">
                      {p.name} → {p.item}
                      <button className="remove-btn" onClick={() => setPrevAssignments(prevAssignments.filter((_, idx) => idx !== i))}>×</button>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </Section>
        </div>

        {/* Action Buttons */}
        <div className="flex justify-center gap-4 mb-8 animate-fade-in-up" style={{ animationDelay: "0.2s" }}>
          <button onClick={startGame} disabled={!canStart || isAnimating}
            className="btn-primary px-8 py-3.5 text-lg">
            <span>{isAnimating ? "사다리 이동 중..." : "사다리 시작!"}</span>
          </button>
          {(results || ladderData) && (
            <button onClick={reset} className="btn-secondary px-6 py-3.5 text-lg">초기화</button>
          )}
        </div>

        {/* Ladder Visualization */}
        {ladderData && (
          <div className="card p-4 md:p-6 mb-6 animate-fade-in overflow-x-auto">
            <div className="ladder-container p-4">
              <LadderCanvas
                names={names}
                items={items}
                bridges={ladderData.bridges}
                mapping={ladderData.mapping}
                onAnimationDone={handleAnimationDone}
              />
            </div>
          </div>
        )}

        {/* Results */}
        {results && animationDone && (
          <div ref={resultRef} className="card p-6 md:p-8 animate-fade-in-up">
            <h2 className="text-2xl font-bold gradient-text mb-6 text-center">배정 결과</h2>
            <div className="grid gap-3">
              {results.map((r, i) => (
                <div key={i} className="result-card flex items-center justify-between animate-bounce-in" style={{ animationDelay: `${i * 0.12}s` }}>
                  <div className="flex items-center gap-3">
                    <span className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center text-sm font-bold text-white shrink-0">{i + 1}</span>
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

        <footer className="text-center text-gray-300 text-xs mt-12 pb-4">사다리타기 © {new Date().getFullYear()}</footer>
      </div>
    </main>
  );
}

function Section({ title, desc, children }: { title: string; desc: string; children: React.ReactNode }) {
  return (
    <div className="mb-2">
      <h2 className="text-lg font-semibold mb-1">{title}</h2>
      <p className="text-gray-400 text-sm mb-4">{desc}</p>
      {children}
    </div>
  );
}

function InputRow({ value, onChange, onAdd, placeholder }: {
  value: string; onChange: (v: string) => void; onAdd: () => void; placeholder: string;
}) {
  return (
    <div className="flex gap-2 mb-3">
      <input className="input-field flex-1" value={value} onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && onAdd()} placeholder={placeholder} />
      <button onClick={onAdd} className="btn-primary px-5 py-2.5 text-sm shrink-0"><span>추가</span></button>
    </div>
  );
}

function TagList({ items, type, onRemove }: { items: string[]; type: "name" | "location"; onRemove: (i: number) => void }) {
  if (items.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item, i) => (
        <span key={i} className={`tag-chip ${type === "name" ? "tag-name" : "tag-location"} animate-bounce-in`}>
          {item}
          <button className="remove-btn" onClick={() => onRemove(i)}>×</button>
        </span>
      ))}
    </div>
  );
}
