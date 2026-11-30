import { VoiceController } from "./index.js";

// Empêche de simuler plusieurs réveils
let hasTriggered = false;

// 1. Détecteur de phrase de réveil simulé
const wakeWordDetector = {
  async start(onWake: () => void) {
    console.log("🟢 JARVIS en veille...");

    if (!hasTriggered) {
      hasTriggered = true;

      setTimeout(() => {
        console.log('🎯 Phrase détectée : "Jarvis, on se réveille !"');
        onWake();
      }, 1000);
    }
  },

  async stop() {
    console.log("🔴 Détecteur désactivé.");
  },
};

// 2. Reconnaissance vocale simulée
const speechRecognizer = {
  async listen(timeoutMs: number) {
    console.log(`🎤 JARVIS écoute (timeout : ${timeoutMs} ms)...`);

    return "Bonjour JARVIS, comment vas-tu ?";
  },
};

// 3. Synthèse vocale simulée
const speechSynthesizer = {
  async speak(text: string) {
    console.log(`🔊 JARVIS : ${text}`);
  },
};

// 4. Intelligence artificielle simulée
const assistant = {
  async replyTo(message: string) {
    console.log(`🧠 Question reçue : ${message}`);

    return "Je fonctionne parfaitement, Driss.";
  },
};

// 5. Création du contrôleur vocal
const jarvis = new VoiceController({
  wakeWordDetector,
  speechRecognizer,
  speechSynthesizer,
  assistant,

  onStateChange(state) {
    console.log(`État : ${state}`);
  },

  listeningTimeoutMs: 10000,
});

// 6. Démarrage de JARVIS
console.log("\n========== DÉMARRAGE JARVIS ==========\n");

await jarvis.start();
