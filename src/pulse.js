// The page requests another wake-up only after processing the last one.
self.onmessage = () => setTimeout(() => self.postMessage("tick"), 500);
