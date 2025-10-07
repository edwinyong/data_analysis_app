import { useEffect, useRef } from "react";
//src/components/chat/chatHeader.tsx
type Props = {
  title: string;
  subtitle?: string;
  isMenuOpen: boolean;
  onToggleMenu: () => void;
  onReset: () => void;
  onClose: () => void;
};

export default function ChatHeader({
  title, subtitle = "How can I help?",
  isMenuOpen, onToggleMenu, onReset, onClose
}: Props) {
  const menuRef = useRef<HTMLDivElement | null>(null);

  // close on outside click
  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (!isMenuOpen) return;
      const m = menuRef.current;
      const btn = document.querySelector(".cw-button-menu");
      if (m && (m.contains(e.target as Node) || btn?.contains(e.target as Node))) return;
      (document.querySelector(".cw-button-menu") as HTMLButtonElement)?.click();
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [isMenuOpen]);

  return (
    <header className="cw-hd">
      <button
        className="cw-button-menu"
        onClick={onToggleMenu}
        aria-haspopup="menu"
        aria-expanded={isMenuOpen}
        aria-label="Open menu"
      >
        <span className="dots" aria-hidden>
          <i/><i/><i/>
        </span>
      </button>

      <div className="cw-hd-id">
        <span className="cw-hd-avatar" aria-hidden> 🤖 </span>
        <div className="cw-hd-txt">
          <div className="cw-hd-title">{title}</div>
          <div className="cw-hd-sub">{subtitle}</div>
        </div>
      </div>

      <button className="cw-close" onClick={onClose} aria-label="Close">✕</button>

      {/* Floating Popover Menu */}
      {isMenuOpen && (
        <div className="cw-pop" role="menu" ref={menuRef}>
          <div className="cw-pop-arrow" />
          <button role="menuitem" className="cw-pop-item" onClick={onReset}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden><path fill="currentColor" d="M12 5V2L7 7l5 5V9a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z"/></svg>
            Reset chat
          </button>
          <button role="menuitem" className="cw-pop-item" onClick={() => window.open('https://khind.com.my','_blank')}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden><path fill="currentColor" d="M14 3h7v7h-2V6.41l-9.29 9.3-1.42-1.42 9.3-9.29H14V3zM5 5h6v2H7v10h10v-4h2v6H5V5z"/></svg>
            Visit site
          </button>
        </div>
      )}
    </header>
  );
}
