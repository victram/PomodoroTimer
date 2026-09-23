import { useRef } from 'react';
import { dragEnd, dragMove, dragStart } from '../lib/electronBridge.js';

// Returns an onMouseDown handler for a draggable background element. Ignores
// clicks that started on a button (or other interactive control) so they
// reach their own onClick normally instead of being hijacked into a drag.
export function useWindowDrag() {
  const draggingRef = useRef(false);

  const handleMouseMove = () => {
    if (draggingRef.current) dragMove();
  };

  const handleMouseUp = () => {
    draggingRef.current = false;
    dragEnd();
    window.removeEventListener('mousemove', handleMouseMove);
    window.removeEventListener('mouseup', handleMouseUp);
  };

  const onMouseDown = (event) => {
    if (event.button !== 0) return;
    if (event.target.closest('button, input, a')) return;
    draggingRef.current = true;
    dragStart();
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  return onMouseDown;
}
