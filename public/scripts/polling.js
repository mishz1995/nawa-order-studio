/** تحديث دوري دون تداخل الطلبات مع إعادة المحاولة عند انقطاع الاتصال. */
window.StepPolling = {
  start(update, interval, { pauseHidden = true } = {}) {
    let timer,
      stopped = false,
      running = false,
      failures = 0;
    const schedule = (delay) => {
      clearTimeout(timer);
      if (!stopped) timer = setTimeout(run, delay);
    };
    const run = async () => {
      if (stopped || running) return;
      if (!navigator.onLine || (pauseHidden && document.hidden)) {
        schedule(interval);
        return;
      }
      running = true;
      try {
        const result = await update();
        failures = result === false ? failures + 1 : 0;
      } catch {
        failures++;
      } finally {
        running = false;
        schedule(Math.min(30000, interval * 2 ** Math.min(failures, 4)));
      }
    };
    const resume = () => {
      if (navigator.onLine && (!pauseHidden || !document.hidden)) schedule(0);
    };
    window.addEventListener("online", resume);
    document.addEventListener("visibilitychange", resume);
    void run();
    return {
      refresh: resume,
      stop() {
        stopped = true;
        clearTimeout(timer);
        window.removeEventListener("online", resume);
        document.removeEventListener("visibilitychange", resume);
      },
    };
  },
};
