import { terminalStory } from "./terminal-story";
import { trackCampaignAction } from "./campaign-measurement";

export function initializeTerminalDemo() {
  const root = document.querySelector<HTMLElement>("[data-terminal-demo]");
  if (!root) return;
  const command = root.querySelector<HTMLElement>("[data-terminal-command]")!;
  const output = root.querySelector<HTMLElement>("[data-terminal-output]")!;
  const status = root.querySelector<HTMLElement>("[data-terminal-status]")!;
  const detail = root.querySelector<HTMLElement>("[data-terminal-detail]")!;
  const resultLine = root.querySelector<HTMLElement>("[data-terminal-result]")!;
  const steps = [...root.querySelectorAll<HTMLButtonElement>("[data-terminal-step]")];
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const playback = new EventTarget();
  let visible = false;
  let completed = false;
  let controller: AbortController | undefined;
  let worker: Worker | undefined;
  let failed = false;
  const playing = () => visible && !document.hidden;

  function changed(signal: AbortSignal, timeout?: number) {
    return new Promise<void>((resolve, reject) => {
      const cleanup = () => { clearTimeout(timer); playback.removeEventListener("change", done); signal.removeEventListener("abort", abort); };
      const done = () => { cleanup(); resolve(); };
      const abort = () => { cleanup(); reject(signal.reason); };
      const timer = timeout === undefined ? undefined : setTimeout(done, timeout);
      playback.addEventListener("change", done, { once: true });
      signal.addEventListener("abort", abort, { once: true });
      if (signal.aborted) abort();
    });
  }
  async function wait(milliseconds: number, signal: AbortSignal) {
    while (milliseconds > 0) {
      if (signal.aborted) throw signal.reason;
      if (!playing()) { await changed(signal); continue; }
      const start = performance.now();
      await changed(signal, milliseconds);
      milliseconds -= performance.now() - start;
    }
  }
  const pane = root.querySelector<HTMLElement>("pre")!;
  // Tells the styles when the output is wider than the terminal, so they can show a scroll cue.
  function measureOverflow() {
    root!.dataset.overflow = String(pane.scrollWidth > pane.clientWidth + 1);
    root!.dataset.overflowY = String(pane.scrollHeight > pane.clientHeight + 1 && pane.scrollTop + pane.clientHeight < pane.scrollHeight - 1);
  }
  window.addEventListener("resize", () => { renderOutput(); measureOverflow(); });
  pane.addEventListener("scroll", measureOverflow, { passive: true });
  function update() {
    playback.dispatchEvent(new Event("change"));
  }
  // Starts as the static result so a resize before the first run redraws it instead of clearing it.
  let tableOutput = output.textContent ?? "";
  // The CLI is a 5.9 MB download, so phones and data-saver visitors run it only when they ask.
  const autoplay = matchMedia("(min-width: 52.5rem)").matches && !(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  let compactOutput = tableOutput;
  function compactComparison(rows: { name: string; operating_margin: number; cost_per_user: number; covenants_passed: boolean }[]) {
    const label = (name: string) => name === "optimized" ? "lower cost" : name;
    const lines = rows.map((row) => {
      const margin = `${row.operating_margin.toFixed(2)}% margin`;
      const cost = `$${row.cost_per_user.toFixed(2)} per user`;
      const verdict = row.covenants_passed ? "meets 60%" : "misses 60%";
      return `${label(row.name)}: ${margin}, ${cost}, ${verdict}`;
    });
    return `${lines.join("\n")}\n\nGrowth misses the 60% margin target. The cheaper request keeps the higher usage above that target.`;
  }
  function tableOverflows() {
    output.classList.remove("whitespace-pre-wrap", "break-words");
    output.textContent = tableOutput;
    return pane.scrollWidth > pane.clientWidth + 1;
  }
  function renderOutput() {
    const compact = Boolean(compactOutput) && (pane.clientWidth < 560 || tableOverflows());
    output.classList.toggle("whitespace-pre-wrap", compact);
    output.classList.toggle("break-words", compact);
    output.textContent = compact ? compactOutput : tableOutput;
  }
  function execute(index: number, signal: AbortSignal) {
    worker ??= new Worker(new URL("./terminal.worker.ts", import.meta.url), { type: "module" });
    return new Promise<{ output: string; exitCode: number; comparison?: { name: string; operating_margin: number; cost_per_user: number; covenants_passed: boolean }[] }>((resolve, reject) => {
      const cleanup = () => { clearTimeout(timer); signal.removeEventListener("abort", abort); };
      const abort = () => { cleanup(); worker?.terminate(); worker = undefined; reject(signal.reason); };
      const timer = setTimeout(() => { cleanup(); worker?.terminate(); worker = undefined; reject(new Error("The demo took too long. Select a step to retry.")); }, 45000);
      signal.addEventListener("abort", abort, { once: true });
      worker!.onerror = () => { cleanup(); reject(new Error("The demo could not start. Select a step to retry, or run the comparison on your machine.")); };
      worker!.onmessage = (event) => {
        cleanup();
        if (event.data.error) reject(new Error(event.data.error));
        else resolve(event.data);
      };
      worker!.postMessage(index);
    });
  }
  async function run(first: number, signal: AbortSignal, singleStep: boolean, userInitiated: boolean) {
    let index = first;
    let cycles = 0;
    try {
      while (!signal.aborted) {
        await wait(1, signal);
        const step = terminalStory[index]!;
        steps.forEach((button, position) => button.setAttribute("aria-current", position === index ? "step" : "false"));
        detail.textContent = step.detail;
        resultLine.textContent = step.result;
        command.textContent = "$ ";
        tableOutput = worker ? "" : "Loading the command-line tool…";
        compactOutput = "";
        renderOutput();
        pane.scrollTo(0, 0);
        measureOverflow();
        root!.dataset.state = "running";
        const text = `profitctl ${step.args.join(" ")}`;
        if (reducedMotion.matches) command.textContent += text;
        else for (const character of text) { await wait(18, signal); command.textContent += character; }
        status.textContent = "Running ProfitCtl…";
        const result = await execute(index, signal);
        if (result.exitCode !== step.exitCode) throw new Error("The example returned an unexpected result. Select a step to retry.");
        const transcript = result.output.replace(/\x1b\[[0-9;]*m/g, "");
        tableOutput = "";
        compactOutput = result.comparison ? compactComparison(result.comparison) : "";
        for (const line of transcript.trimEnd().split("\n")) {
          await wait(reducedMotion.matches ? 1 : 45, signal);
          tableOutput += line + "\n";
          renderOutput();
          pane.scrollTop = pane.scrollHeight;
        }
        pane.scrollTo(0, 0);
        renderOutput();
        measureOverflow();
        const marginFailed = step.args[0] === "simulate" && result.exitCode === 1;
        root!.dataset.state = marginFailed ? "risk" : "pass";
        status.textContent = marginFailed ? "Margin target failed" : step.args[0] === "compare" ? "Comparison complete" : "Command complete";
        if (userInitiated && step.args[0] === "compare") trackCampaignAction("example_comparison_completed");
        if (singleStep || reducedMotion.matches) { completed = true; controller = undefined; update(); return; }
        await wait(index === 3 ? 8000 : 5500, signal);
        index++;
        if (index === terminalStory.length) {
          root!.dataset.cycles = String(++cycles);
          index = 0;
        }
      }
    } catch (failure) {
      if (signal.aborted) return;
      failed = true;
      root!.dataset.state = "error";
      status.textContent = "Demo unavailable";
      output.textContent = failure instanceof Error ? failure.message : "Select a step to retry, or run the comparison on your machine.";
      worker?.terminate(); worker = undefined; controller = undefined;
      update();
    }
  }
  function launch(index: number, singleStep: boolean, userInitiated = false) {
    controller?.abort();
    controller = new AbortController();
    completed = false;
    failed = false;
    visible = true;
    root!.dataset.cycles = "0";
    update();
    if (userInitiated) trackCampaignAction("demo_started");
    void run(index, controller.signal, singleStep, userInitiated);
  }
  steps.forEach((button, index) => button.addEventListener("click", (event) => launch(index, true, event.isTrusted)));
  const observer = new IntersectionObserver(([entry]) => {
    visible = Boolean(entry?.isIntersecting);
    update();
    if (autoplay && visible && !controller && !failed && !completed) launch(terminalStory.length - 1, reducedMotion.matches);
  }, { threshold: 0.15 });
  observer.observe(root);
  document.addEventListener("visibilitychange", update);
  window.addEventListener("pagehide", () => { controller?.abort(); worker?.terminate(); observer.disconnect(); }, { once: true });
  update();
}
