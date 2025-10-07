// src/components/chat/TypingDots.tsx
export function TypingDots() {
  return (
    <div className="cw-typing-dots" aria-live="polite" aria-label="Assistant is typing">
      <span></span><span></span><span></span>
    </div>
  );
}