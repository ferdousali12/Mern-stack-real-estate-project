import { useEffect, useRef } from "react";

export function Modal({ labelledBy, onClose, className, children }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    const trigger = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) {
        trigger.focus({ preventScroll: true });
      }
    };
  }, []);

  const close = () => {
    ref.current.close();
    onClose();
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      className={`fixed inset-0 m-0 h-full max-h-none w-full max-w-none justify-center bg-transparent backdrop:bg-slate-950/50 open:flex ${className}`}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      {children}
    </dialog>
  );
}
