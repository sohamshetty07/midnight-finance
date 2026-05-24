'use client';

import React, { useState, useEffect } from 'react';
import { triggerHaptic } from '@/lib/haptics';

export default function Login() {
  const [pin, setPin] = useState<string>('');
  const [shake, setShake] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const handleKeyPress = (digit: string) => {
    if (submitting || shake) return;
    triggerHaptic('tap');

    if (digit === '⌫') {
      setPin((prev) => prev.slice(0, -1));
      return;
    }

    if (pin.length < 4) {
      const newPin = pin + digit;
      setPin(newPin);
    }
  };

  // Submit passcode when PIN length reaches 4 digits
  useEffect(() => {
    if (pin.length === 4) {
      submitPasscode(pin);
    }
  }, [pin]);

  const submitPasscode = async (enteredPin: string) => {
    setSubmitting(true);
    
    try {
      const response = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: enteredPin }),
      });

      const result = await response.json();

      if (result.success) {
        triggerHaptic('success');
        // Force full refresh to '/' to re-trigger Next.js middleware checking
        window.location.href = '/';
      } else {
        triggerAuthFailure();
      }
    } catch (error) {
      console.error('Authentication request failed:', error);
      triggerAuthFailure();
    }
  };

  const triggerAuthFailure = () => {
    triggerHaptic('error');
    setShake(true);
    // Allow the horizontal shake animation to run before clearing the PIN
    setTimeout(() => {
      setPin('');
      setShake(false);
      setSubmitting(false);
    }, 450);
  };

  return (
    <div className="flex flex-col flex-1 h-[100dvh] justify-between bg-black p-8 text-[#f5f5f7] select-none max-w-md mx-auto relative overflow-hidden">
      
      {/* Dynamic inline shake style for visual feedback */}
      <style jsx global>{`
        @keyframes horizontalShake {
          0%, 100% { transform: translateX(0); }
          20%, 60% { transform: translateX(-10px); }
          40%, 80% { transform: translateX(10px); }
        }
        .shake-dots {
          animation: horizontalShake 0.4s ease-in-out;
        }
      `}</style>

      {/* Header title */}
      <div className="flex-1 flex flex-col justify-center items-center">
        <h1 className="font-bold tracking-[0.3em] text-sm text-[#f5f5f7] uppercase mb-16">
          FINANCES
        </h1>

        {/* Minimal Passcode dots */}
        <div className={`flex gap-6 justify-center items-center py-4 ${shake ? 'shake-dots' : ''}`}>
          {Array.from({ length: 4 }).map((_, idx) => {
            const isActive = pin.length > idx;
            return (
              <div
                key={idx}
                className={`w-3.5 h-3.5 rounded-full transition-all duration-150 ${
                  isActive ? 'bg-[#f5f5f7] scale-110 shadow-sm shadow-white/20' : 'bg-zinc-800 border border-zinc-700/60'
                }`}
              />
            );
          })}
        </div>
      </div>

      {/* Keypad */}
      <div className="w-full max-w-xs mx-auto grid grid-cols-3 gap-y-4 gap-x-8 pb-10">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((key, index) => {
          if (key === '') {
            return <div key={index} />;
          }

          return (
            <button
              key={index}
              onClick={() => handleKeyPress(key)}
              className="h-16 flex items-center justify-center text-2xl font-light text-zinc-300 active:bg-zinc-900/60 rounded-full transition-colors duration-100 touch-manipulation focus:outline-none"
            >
              {key}
            </button>
          );
        })}
      </div>
      
      {/* Safe Area Footer Spacer */}
      <div className="h-4" />
    </div>
  );
}
