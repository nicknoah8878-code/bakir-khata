import React, { useState } from 'react';
import { Delete, X } from 'lucide-react';
import { enToBnDigits } from '../utils/numbers';

interface CalculatorModalProps {
  open: boolean;
  onClose: () => void;
}

export function CalculatorModal({ open, onClose }: CalculatorModalProps) {
  const [expr, setExpr] = useState('');
  const [result, setResult] = useState('0');

  if (!open) return null;

  const evaluateSafe = (raw: string): string => {
    const cleaned = raw.replace(/[^0-9+\-*/.]/g, '');
    if (!cleaned) return '0';
    try {
      const tokens = cleaned.match(/(\d+(?:\.\d+)?|[+\-*/])/g);
      if (!tokens || tokens.length === 0) return '0';
      // Simple left-to-right MDAS parser
      const values: number[] = [];
      const ops: string[] = [];
      const prec = (op: string) => (op === '*' || op === '/' ? 2 : 1);
      const applyOp = () => {
        const b = values.pop() ?? 0;
        const a = values.pop() ?? 0;
        const op = ops.pop();
        if (op === '+') values.push(a + b);
        else if (op === '-') values.push(a - b);
        else if (op === '*') values.push(a * b);
        else if (op === '/') values.push(b === 0 ? 0 : a / b);
      };
      for (const tok of tokens) {
        if (/^[+\-*/]$/.test(tok)) {
          while (ops.length > 0 && prec(ops[ops.length - 1]) >= prec(tok)) {
            applyOp();
          }
          ops.push(tok);
        } else {
          values.push(Number(tok));
        }
      }
      while (ops.length > 0) applyOp();
      const val = values[0] ?? 0;
      return Number.isFinite(val) ? String(Math.round(val * 100) / 100) : '0';
    } catch {
      return '0';
    }
  };

  const handlePress = (key: string) => {
    if (key === 'C') {
      setExpr('');
      setResult('0');
      return;
    }
    if (key === 'BACK') {
      const next = expr.slice(0, -1);
      setExpr(next);
      setResult(next ? evaluateSafe(next) : '0');
      return;
    }
    if (key === '=') {
      const val = evaluateSafe(expr);
      setExpr(val);
      setResult(val);
      return;
    }
    const next = expr + key;
    setExpr(next);
    if (!/[+\-*/.]$/.test(next)) {
      setResult(evaluateSafe(next));
    }
  };

  const buttons = [
    ['C', '/', '*', 'BACK'],
    ['7', '8', '9', '-'],
    ['4', '5', '6', '+'],
    ['1', '2', '3', '='],
    ['0', '00', '.'],
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-2xl">
        <div className="bg-[#164273] text-white px-4 py-3 flex items-center justify-between">
          <span className="text-sm font-bold">হিসাব ক্যালকুলেটর</span>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-white/15">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 bg-slate-50 dark:bg-slate-800/60 text-right border-b border-slate-200 dark:border-slate-800">
          <div className="text-xs font-mono-num text-slate-500 min-h-[18px] truncate">
            {expr ? enToBnDigits(expr) : '০'}
          </div>
          <div className="text-2xl font-bold font-mono-num text-slate-900 dark:text-white mt-1">
            ৳ {enToBnDigits(result)}
          </div>
        </div>
        <div className="p-3 grid grid-cols-4 gap-2">
          {buttons.flat().map((btn) => (
            <button
              key={btn}
              type="button"
              onClick={() => handlePress(btn)}
              className={`min-h-[48px] rounded-xl font-bold font-mono-num text-base flex items-center justify-center transition-colors ${
                btn === '='
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : btn === 'C'
                  ? 'bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
                  : ['/', '*', '-', '+'].includes(btn)
                  ? 'bg-sky-100 dark:bg-sky-950/50 text-[#164273] dark:text-sky-300'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700'
              } ${btn === '0' ? 'col-span-2' : ''}`}
            >
              {btn === 'BACK' ? <Delete className="w-4 h-4" /> : enToBnDigits(btn)}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
