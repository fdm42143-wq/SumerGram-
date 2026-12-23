import React, { useState } from 'react';
import { Delete, Lock } from 'lucide-react';
import { hashPasscode } from '../lib/mediaUtils';

interface PasscodeLockProps {
  expectedHash: string;
  onUnlock: () => void;
}

export const PasscodeLock: React.FC<PasscodeLockProps> = ({ expectedHash, onUnlock }) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);

  const pushDigit = async (digit: string) => {
    if (pin.length >= 4) return;
    setError(false);
    const next = pin + digit;
    setPin(next);
    if (next.length === 4) {
      const h = await hashPasscode(next);
      if (h === expectedHash) {
        onUnlock();
      } else {
        setError(true);
        setTimeout(() => setPin(''), 350);
      }
    }
  };

  const popDigit = () => {
    setError(false);
    setPin((p) => p.slice(0, -1));
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#070d16]/95 p-6 text-white backdrop-blur-2xl">
      <div className="flex w-full max-w-[300px] flex-col items-center text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-sky-500/20 text-sky-400">
          <Lock className="h-8 w-8" />
        </div>
        <h2 className="text-xl font-bold">سومرگرام مقفل</h2>
        <p className="mt-1 text-xs text-slate-400">أدخل رمز المرور المكوّن من 4 أرقام</p>

        <div className="my-7 flex items-center gap-4">
          {[0, 1, 2, 3].map((idx) => (
            <span
              key={idx}
              className={`h-4 w-4 rounded-full border transition-all duration-150 ${
                error
                  ? 'scale-110 border-rose-500 bg-rose-500'
                  : idx < pin.length
                    ? 'scale-110 border-sky-400 bg-sky-400'
                    : 'border-white/35 bg-transparent'
              }`}
            />
          ))}
        </div>

        {error && (
          <p className="mb-4 text-xs font-semibold text-rose-400">الرمز غير صحيح، حاول مجدداً</p>
        )}

        <div className="grid w-full grid-cols-3 gap-3.5" dir="ltr">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => pushDigit(d)}
              className="sg-tabular flex h-16 w-full items-center justify-center rounded-full bg-white/10 text-2xl font-semibold transition active:scale-95 active:bg-white/20"
            >
              {d}
            </button>
          ))}
          <div />
          <button
            type="button"
            onClick={() => pushDigit('0')}
            className="sg-tabular flex h-16 w-full items-center justify-center rounded-full bg-white/10 text-2xl font-semibold transition active:scale-95 active:bg-white/20"
          >
            0
          </button>
          <button
            type="button"
            onClick={popDigit}
            aria-label="حذف رقم"
            className="flex h-16 w-full items-center justify-center rounded-full text-slate-300 transition active:scale-95 active:bg-white/10"
          >
            <Delete className="h-6 w-6" />
          </button>
        </div>
      </div>
    </div>
  );
};
