import type { Assistant } from "@jarvis/core";

export type VoiceState =
  | "standby"
  | "waking"
  | "listening"
  | "thinking"
  | "speaking"
  | "error"
  | "stopped";

export interface WakeWordDetector {
  start(onWake: () => void): Promise<void>;
  stop(): Promise<void>;
}

export interface SpeechRecognizer {
  listen(timeoutMs: number): Promise<string | null>;
}

export interface SpeechSynthesizer {
  speak(text: string): Promise<void>;
}

export interface VoiceControllerOptions {
  wakeWordDetector: WakeWordDetector;
  speechRecognizer: SpeechRecognizer;
  speechSynthesizer: SpeechSynthesizer;
  assistant: Pick<Assistant, "replyTo">;
  onStateChange?: (state: VoiceState) => void;
  listeningTimeoutMs?: number;
}

export class VoiceController {
  private state: VoiceState = "stopped";
  private active = false;
  private processing = false;

  private readonly timeoutMs: number;

  constructor(
    private readonly options: VoiceControllerOptions
  ) {
    this.timeoutMs = options.listeningTimeoutMs ?? 10000;
  }

  private setState(state: VoiceState): void {
    this.state = state;
    this.options.onStateChange?.(state);
  }

  getState(): VoiceState {
    return this.state;
  }

  async start(): Promise<void> {
    if (this.active) return;

    this.active = true;
    this.setState("standby");

    try {
      await this.options.wakeWordDetector.start(() => {
        void this.handleWakeWord();
      });
    } catch (error) {
      this.active = false;
      this.setState("error");
      throw error;
    }
  }

  private async handleWakeWord(): Promise<void> {
    if (!this.active || this.processing) return;

    this.processing = true;

    try {
      await this.options.wakeWordDetector.stop();

      if (!this.active) return;

      this.setState("waking");

      await this.options.speechSynthesizer.speak(
        "À votre service, Driss."
      );

      if (!this.active) return;

      this.setState("listening");

      const userMessage =
        await this.options.speechRecognizer.listen(
          this.timeoutMs
        );

      if (!this.active) return;

      if (!userMessage?.trim()) {
        await this.options.speechSynthesizer.speak(
          "Je vous écoute lorsque vous serez prêt."
        );
        return;
      }

      this.setState("thinking");

      const reply = await this.options.assistant.replyTo(
        userMessage.trim()
      );

      if (!this.active) return;

      this.setState("speaking");

      await this.options.speechSynthesizer.speak(reply);

    } catch (error) {
      this.setState("error");

      const message =
        error instanceof Error ? error.message : String(error);

      console.error("[VoiceController]", message);

    } finally {
      this.processing = false;

      if (this.active) {
        this.setState("standby");

        try {
          await this.options.wakeWordDetector.start(() => {
            void this.handleWakeWord();
          });
        } catch (error) {
          this.setState("error");
          console.error("[WakeWordDetector]", error);
        }
      }
    }
  }

  async stop(): Promise<void> {
    this.active = false;

    await this.options.wakeWordDetector.stop();

    this.setState("stopped");
  }
}
