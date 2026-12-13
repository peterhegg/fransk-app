import { useEffect, useRef, useState } from "react";
import { canVibrate, effectPrefs } from "./frame/effects.js";

// Hand-rolled instead of framer-motion's Reorder: there the dragged row drifts
// away from the finger as soon as a scroll container auto-scrolls.

const PICK_UP_VIBRATION_MS = 15;
const EDGE = 60;
const MAX_SPEED = 14;
const MOVE_SLOP = 6;

export function moveItem(items, from, to) {
  if (from < 0 || from >= items.length || to < 0 || to >= items.length || from === to) return items;
  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

// rows: [{ top, height }] before the drag. The leading edge of the dragged row
// decides: it takes a place once it passes the middle of the row there.
export function dropIndex(rows, from, offset) {
  const top = rows[from].top + offset;
  const bottom = top + rows[from].height;
  let index = from;
  while (index > 0 && top < rows[index - 1].top + rows[index - 1].height / 2) index--;
  if (index !== from) return index;
  while (index < rows.length - 1 && bottom > rows[index + 1].top + rows[index + 1].height / 2) index++;
  return index;
}

const controlStyle = {
  width: 44, height: 44, flexShrink: 0, padding: 0, border: "none", borderRadius: 10,
  display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16,
};

function ArrowButton({ symbol, label, disabled, onClick }) {
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick}
      style={{ ...controlStyle, background: disabled ? "transparent" : "var(--track)", color: disabled ? "var(--text-subtle)" : "var(--cream)", opacity: disabled ? 0.4 : 1, cursor: disabled ? "default" : "pointer" }}>
      {symbol}
    </button>
  );
}

// Drag-to-reorder list of ids. `style` styles the scroll container; the list
// auto-scrolls when an item is dragged near its top or bottom edge.
export default function SortableList({ items, onReorder, getLabel = String, renderItem, style }) {
  const scrollRef = useRef(null);
  const listRef = useRef(null);
  const stopRef = useRef(null);
  const [drag, setDrag] = useState(null); // { from, to, offset, height }

  useEffect(() => () => stopRef.current?.(), []);

  const pickUp = (e, from) => {
    if (e.button > 0 || stopRef.current) return;
    e.preventDefault();
    if (canVibrate() && effectPrefs().vibration) {
      try { navigator.vibrate(PICK_UP_VIBRATION_MS); } catch { /* not allowed here */ }
    }

    const scroller = scrollRef.current;
    const rows = Array.from(listRef.current.children, (el) => ({ top: el.offsetTop, height: el.offsetHeight }));
    const last = rows[rows.length - 1];
    const { pointerId, clientY: startY } = e;
    const startScroll = scroller.scrollTop;
    let y = startY;
    let moved = false;
    let to = from;
    let frame = 0;

    const update = () => {
      const raw = y - startY + scroller.scrollTop - startScroll;
      const offset = Math.min(Math.max(raw, -rows[from].top), last.top + last.height - rows[from].top - rows[from].height);
      to = dropIndex(rows, from, offset);
      setDrag({ from, to, offset, height: rows[from].height });
    };

    const autoScroll = () => {
      const box = scroller.getBoundingClientRect();
      const up = box.top + EDGE - y;
      const down = y - (box.bottom - EDGE);
      const push = up > 0 ? -up : down > 0 ? down : 0;
      if (moved && push) {
        const before = scroller.scrollTop;
        scroller.scrollTop += Math.sign(push) * Math.ceil(Math.min(1, Math.abs(push) / EDGE) * MAX_SPEED);
        if (scroller.scrollTop !== before) update();
      }
      frame = requestAnimationFrame(autoScroll);
    };

    const onMove = (ev) => {
      if (ev.pointerId !== pointerId) return;
      y = ev.clientY;
      if (Math.abs(y - startY) > MOVE_SLOP) moved = true;
      update();
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      stopRef.current = null;
    };
    const onUp = (ev) => {
      if (ev.pointerId !== pointerId) return;
      stop();
      setDrag(null);
      if (to !== from) onReorder(moveItem(items, from, to));
    };
    const onCancel = (ev) => {
      if (ev.pointerId !== pointerId) return;
      stop();
      setDrag(null);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    stopRef.current = stop;
    frame = requestAnimationFrame(autoScroll);
    update();
  };

  // How far a row is pushed aside, and the place it would end up in.
  const placeOf = (i) => {
    if (!drag) return { shift: 0, place: i };
    const { from, to, offset, height } = drag;
    if (i === from) return { shift: offset, place: to };
    if (i > from && i <= to) return { shift: -height, place: i - 1 };
    if (i < from && i >= to) return { shift: height, place: i + 1 };
    return { shift: 0, place: i };
  };

  return (
    <div ref={scrollRef} style={{ overflowY: "auto", overflowAnchor: "none", ...style }}>
      <ol ref={listRef} style={{ position: "relative", listStyle: "none", margin: 0, padding: 0 }}>
        {items.map((id, i) => {
          const label = getLabel(id);
          const dragged = drag?.from === i;
          const { shift, place } = placeOf(i);
          return (
            <li key={id} style={{ position: "relative", zIndex: dragged ? 1 : 0, display: "flex", alignItems: "center", gap: 4, padding: "4px 0 4px 4px", background: "var(--surface-solid)", borderBottom: "1px solid var(--border)", borderRadius: dragged ? 10 : 0, boxShadow: dragged ? "0 0 0 2px var(--cream)" : "none", transform: drag ? `translateY(${shift}px)` : "none", transition: drag && !dragged ? "transform 0.15s ease" : "none" }}>
              {renderItem(id, place)}
              <ArrowButton symbol="↑" label={`Flytt ${label} opp`} disabled={i === 0} onClick={() => onReorder(moveItem(items, i, i - 1))} />
              <ArrowButton symbol="↓" label={`Flytt ${label} ned`} disabled={i === items.length - 1} onClick={() => onReorder(moveItem(items, i, i + 1))} />
              {/* Pointer-only: keyboard and screen reader users have the arrow buttons. */}
              <div data-drag-handle aria-hidden="true" title="Dra for å flytte"
                onPointerDown={(e) => pickUp(e, i)}
                onContextMenu={(e) => e.preventDefault()}
                // Keeps a surrounding swipe-to-close sheet from reacting to the drag.
                onTouchStart={(e) => e.stopPropagation()}
                style={{ ...controlStyle, touchAction: "none", userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none", cursor: dragged ? "grabbing" : "grab", color: dragged ? "var(--cream)" : "var(--text-subtle)" }}>
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="M3 6h14M3 10h14M3 14h14" />
                </svg>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
