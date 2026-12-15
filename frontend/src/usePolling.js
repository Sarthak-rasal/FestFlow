import { useEffect } from "react";

// Run a function now and then every few seconds (used for live numbers).
export default function usePolling(fn, ms = 5000, deps = []) {
  useEffect(() => {
    fn();
    const timer = setInterval(fn, ms);
    return () => clearInterval(timer);
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
}
