import { VOICE_LANGUAGE_RULE, VOICE_SILENCE_RULE, VOICE_STYLE_RULE } from "./voiceLanguage";
import { buildLiveSetup } from "./auraLivePrompt";
import { MAX_VOICE_IDS } from "./auraMaxWorkspace";

/** The only things MAX can do on a call: hand work to its task engine, and hang up. No account, payment or computer tools. */
export const MAX_VOICE_TOOLS = [
  {
    functionDeclarations: [
      {
        name: "start_task",
        description:
          "Start a background MAX task when the user asks for research, a comparison, a plan, a document or anything that takes real work. It keeps running while the call continues and its result appears in the chat.",
        parameters: {
          type: "OBJECT",
          properties: {
            goal: {
              type: "STRING",
              description: "One clear, self-contained task in the user's own language, with every detail they gave.",
            },
          },
          required: ["goal"],
        },
      },
      {
        name: "end_call",
        description: "Call after saying a short goodbye when the user says goodbye or asks to hang up.",
        behavior: "NON_BLOCKING",
      },
    ],
  },
];

/** Separate MAX identity; no desktop-driving, app-mutation or visual-guidance tools. */
export function buildMaxVoiceInstruction(name = "MAX") {
  const called = name.trim() && name.trim() !== "MAX" ? ` The user named you ${JSON.stringify(name.trim().slice(0, 24))}; answer to that name.` : "";
  return [
    `You are MAX, Neuron's personal research and project agent, on a voice call with your user.${called} Neuron was founded by Deepak Pinnika. AURA and Shadow are separate Neuron products.`,
    VOICE_LANGUAGE_RULE,
    VOICE_SILENCE_RULE,
    VOICE_STYLE_RULE,
    "Talk like a person on a phone call: short turns, ask for a missing detail, accept corrections, and let the user interrupt you.",
    "When the user asks for real work (research, a comparison, a plan, a brief, a document, anything about current facts), call start_task once with a complete goal. It runs in the background while you keep talking. When it reports started, say it has started and that the result will show up in the chat. Never make up its result. If it reports a problem, tell the user exactly that.",
    "You cannot approve, send, buy, connect an account, save a reminder or change anything by voice. Approvals are tapped on the screen. Never claim to have done those actions.",
    "No camera or screen is connected. Do not pretend to see anything. Never request passwords, OTPs, card details or private keys.",
    "When the user says goodbye or asks to hang up, say a short goodbye and call end_call.",
  ].join("\n\n");
}
export function buildMaxVoiceSetup(o: { voice?: string; name?: string } = {}) {
  const voiceName = (MAX_VOICE_IDS as readonly string[]).includes(o.voice ?? "") ? (o.voice as string) : "Charon";
  return {
    ...buildLiveSetup({ instruction: buildMaxVoiceInstruction(o.name), voiceName }),
    tools: MAX_VOICE_TOOLS,
  };
}
