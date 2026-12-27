import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
type Callbacks = {
  onState: (s: string) => void;
  onUserText: (s: string, fresh: boolean) => void;
  onAuraText: (s: string) => void;
  onTurn: (user: string, max: string) => void;
  onTurnEnd: () => void;
  onTool: (name: string, args: Record<string, unknown>) => Promise<{ response: Record<string, unknown> }>;
};
const fake = vi.hoisted(() => ({
  start: vi.fn(async () => {}),
  close: vi.fn(),
  mic: vi.fn(),
  speaker: vi.fn(),
  interrupt: vi.fn(),
  construct: vi.fn(),
  config: null as unknown,
  callback: null as unknown,
}));
vi.mock("@/lib/auraLive", () => ({
  AuraLiveSession: class {
    constructor(config: () => unknown, callback: unknown) {
      fake.construct();
      fake.config = config();
      fake.callback = callback;
    }
    start = fake.start;
    close = fake.close;
    setMic = fake.mic;
    setSpeaker = fake.speaker;
    interrupt = fake.interrupt;
  },
}));
import { AuraMaxVoice } from "./AuraMaxVoice";
const cb = () => fake.callback as Callbacks;
afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  fake.config = null;
  fake.callback = null;
});
describe("MAX voice call", () => {
  it("explains the microphone first and never starts for someone who is signed out", () => {
    render(<AuraMaxVoice open signedIn={false} onClose={() => {}} />);
    expect(screen.getByText(/microphone stays on for the whole conversation/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Talk to MAX" })).toBeDisabled();
    expect(fake.construct).not.toHaveBeenCalled();
  });
  it("waits for the first-time tap, then remembers it", async () => {
    const seen = vi.fn();
    render(<AuraMaxVoice open signedIn onClose={() => {}} onIntroSeen={seen} />);
    expect(fake.construct).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Talk to MAX" }));
    await waitFor(() => expect(fake.start).toHaveBeenCalledOnce());
    expect(seen).toHaveBeenCalledOnce();
    expect(fake.config).toEqual({ surface: "max" });
    expect(screen.getByRole("region", { name: "Call with MAX" })).toBeInTheDocument();
  });
  it("starts straight away once the intro was seen, with mute, speaker and end", async () => {
    const onClose = vi.fn();
    render(<AuraMaxVoice open signedIn introSeen name="Nova" onClose={onClose} />);
    await waitFor(() => expect(fake.start).toHaveBeenCalledOnce());
    act(() => cb().onState("listening"));
    fireEvent.click(screen.getByRole("button", { name: "Mute microphone" }));
    expect(fake.mic).toHaveBeenCalledWith(false);
    expect(screen.getByRole("status")).toHaveTextContent("You are muted");
    fireEvent.click(screen.getByRole("button", { name: "Mute speaker" }));
    expect(fake.speaker).toHaveBeenCalledWith(false);
    fireEvent.click(screen.getByRole("button", { name: "End call" }));
    expect(fake.close).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledOnce();
  });
  it("starts a task MAX asks for and tells MAX the real outcome", async () => {
    const onStartTask = vi.fn(async () => "Not started: the user's task limit is used up.");
    render(<AuraMaxVoice open signedIn introSeen onClose={() => {}} onStartTask={onStartTask} />);
    await waitFor(() => expect(fake.start).toHaveBeenCalledOnce());
    const answer = await cb().onTool("start_task", { goal: "Compare three phones under 25,000 rupees" });
    expect(onStartTask).toHaveBeenCalledWith("Compare three phones under 25,000 rupees");
    expect(answer.response["result"]).toBe("Not started: the user's task limit is used up.");
    expect((await cb().onTool("send_email", {})).response["result"]).toBe("That is not available on a call.");
  });
  it("keeps what was said as text when the call ends, and hangs up on goodbye", async () => {
    const onTranscript = vi.fn();
    const onClose = vi.fn();
    render(<AuraMaxVoice open signedIn introSeen onClose={onClose} onTranscript={onTranscript} />);
    await waitFor(() => expect(fake.start).toHaveBeenCalledOnce());
    act(() => cb().onTurn("What's the weather in Hyderabad?", "I can't see live weather on a call."));
    await act(async () => {
      await cb().onTool("end_call", {});
    });
    expect(onClose).not.toHaveBeenCalled();
    act(() => cb().onTurnEnd());
    expect(fake.close).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledOnce();
    expect(onTranscript).toHaveBeenCalledOnce();
    expect(onTranscript.mock.calls[0]?.[0]).toEqual([
      { who: "you", text: "What's the weather in Hyderabad?" },
      { who: "max", text: "I can't see live weather on a call." },
    ]);
  });
  it("hangs up when MAX is left, and ignores updates that arrive afterwards", async () => {
    const view = render(<AuraMaxVoice open signedIn introSeen onClose={() => {}} />);
    await waitFor(() => expect(fake.start).toHaveBeenCalledOnce());
    view.unmount();
    expect(fake.close).toHaveBeenCalled();
    cb().onState("speaking");
  });
  it("shows a failed call with a way to try again", async () => {
    fake.start.mockRejectedValueOnce(new Error("no mic"));
    render(<AuraMaxVoice open signedIn introSeen onClose={() => {}} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("The call could not start");
    fireEvent.click(screen.getByRole("button", { name: "Call again" }));
    await waitFor(() => expect(fake.start).toHaveBeenCalledTimes(2));
  });
});
