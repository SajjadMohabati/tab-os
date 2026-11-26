import { useEffect, useState } from "react";
import { Delete } from "lucide-react";
import { cn } from "../../lib/utils";

export function CalculatorApp() {
  const [display, setDisplay] = useState("0");
  const [stored, setStored] = useState<number | null>(null);
  const [op, setOp] = useState<"+" | "-" | "*" | "/" | null>(null);
  const [fresh, setFresh] = useState(true);
  const [expr, setExpr] = useState("");

  const inputDigit = (d: string) => {
    if (fresh) {
      setDisplay(d === "." ? "0." : d);
      setFresh(false);
    } else {
      if (d === "." && display.includes(".")) return;
      setDisplay(display === "0" && d !== "." ? d : display + d);
    }
  };

  const compute = (a: number, b: number, operator: "+" | "-" | "*" | "/") => {
    switch (operator) {
      case "+":
        return a + b;
      case "-":
        return a - b;
      case "*":
        return a * b;
      case "/":
        return b === 0 ? NaN : a / b;
    }
  };

  const formatNum = (n: number) => {
    if (!Number.isFinite(n)) return "Error";
    return String(Number(n.toPrecision(12)));
  };

  const chooseOp = (nextOp: "+" | "-" | "*" | "/") => {
    const cur = parseFloat(display);
    if (stored !== null && op && !fresh) {
      const res = compute(stored, cur, op);
      setStored(res);
      setDisplay(formatNum(res));
      setExpr(`${formatNum(res)} ${nextOp}`);
    } else {
      setStored(cur);
      setExpr(`${display} ${nextOp}`);
    }
    setOp(nextOp);
    setFresh(true);
  };

  const evaluate = () => {
    if (stored === null || !op) return;
    const cur = parseFloat(display);
    const res = compute(stored, cur, op);
    setExpr(`${stored} ${op} ${cur} =`);
    setDisplay(formatNum(res));
    setStored(null);
    setOp(null);
    setFresh(true);
  };

  const clearAll = () => {
    setDisplay("0");
    setStored(null);
    setOp(null);
    setFresh(true);
    setExpr("");
  };

  const backspace = () => {
    if (fresh) return;
    setDisplay((prev) => (prev.length <= 1 ? "0" : prev.slice(0, -1)));
  };

  const toggleSign = () => {
    const n = parseFloat(display);
    if (!Number.isFinite(n)) return;
    setDisplay(formatNum(-n));
  };

  const percent = () => {
    const n = parseFloat(display);
    if (!Number.isFinite(n)) return;
    setDisplay(formatNum(n / 100));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        (e.target as HTMLElement)?.tagName === "INPUT" ||
        (e.target as HTMLElement)?.tagName === "TEXTAREA"
      ) {
        return;
      }
      if (/^[0-9.]$/.test(e.key)) inputDigit(e.key);
      else if (e.key === "+" || e.key === "-" || e.key === "*" || e.key === "/")
        chooseOp(e.key);
      else if (e.key === "Enter" || e.key === "=") evaluate();
      else if (e.key === "Backspace") backspace();
      else if (e.key === "Escape") clearAll();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const keys = [
    { label: "AC", kind: "fn", onClick: clearAll },
    { label: "±", kind: "fn", onClick: toggleSign },
    { label: "%", kind: "fn", onClick: percent },
    { label: "÷", kind: "op", active: op === "/", onClick: () => chooseOp("/") },
    { label: "7", kind: "num", onClick: () => inputDigit("7") },
    { label: "8", kind: "num", onClick: () => inputDigit("8") },
    { label: "9", kind: "num", onClick: () => inputDigit("9") },
    { label: "×", kind: "op", active: op === "*", onClick: () => chooseOp("*") },
    { label: "4", kind: "num", onClick: () => inputDigit("4") },
    { label: "5", kind: "num", onClick: () => inputDigit("5") },
    { label: "6", kind: "num", onClick: () => inputDigit("6") },
    { label: "−", kind: "op", active: op === "-", onClick: () => chooseOp("-") },
    { label: "1", kind: "num", onClick: () => inputDigit("1") },
    { label: "2", kind: "num", onClick: () => inputDigit("2") },
    { label: "3", kind: "num", onClick: () => inputDigit("3") },
    { label: "+", kind: "op", active: op === "+", onClick: () => chooseOp("+") },
    { label: "0", kind: "num", wide: true, onClick: () => inputDigit("0") },
    { label: ".", kind: "num", onClick: () => inputDigit(".") },
    { label: "=", kind: "eq", onClick: evaluate },
  ];

  return (
    <div dir="ltr" className="flex h-full flex-col justify-between p-4 select-none">
      {/* Display */}
      <div className="mb-3 flex flex-col items-end justify-end rounded-2xl bg-black/20 px-4 py-3">
        <div className="flex w-full items-center justify-between">
          <button
            type="button"
            onClick={backspace}
            aria-label="Backspace"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-glass-muted hover:bg-white/10 hover:text-glass-primary cursor-pointer"
          >
            <Delete className="h-3.5 w-3.5" />
          </button>
          <span className="h-4 truncate font-mono text-[11px] text-glass-muted">
            {expr}
          </span>
        </div>
        <div className="mt-1 w-full truncate text-right font-mono text-3xl font-bold tabular-nums text-glass-primary">
          {display}
        </div>
      </div>

      {/* Keypad */}
      <div className="grid flex-1 grid-cols-4 gap-2">
        {keys.map((k) => (
          <button
            key={k.label}
            type="button"
            onClick={k.onClick}
            className={cn(
              "flex items-center justify-center rounded-2xl text-base font-bold transition-all active:scale-95 cursor-pointer",
              k.wide && "col-span-2",
              k.kind === "num" &&
                "bg-white/10 text-glass-primary hover:bg-white/18",
              k.kind === "fn" &&
                "bg-white/18 text-glass-primary hover:bg-white/25",
              k.kind === "op" &&
                (k.active
                  ? "bg-white text-slate-950"
                  : "bg-amber-500/85 text-slate-950 hover:bg-amber-400"),
              k.kind === "eq" &&
                "bg-sky-400 text-slate-950 hover:bg-sky-300"
            )}
          >
            {k.label}
          </button>
        ))}
      </div>
    </div>
  );
}
