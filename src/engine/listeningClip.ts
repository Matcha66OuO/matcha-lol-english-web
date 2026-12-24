import manifest from "../data/listeningAudioManifest.json";

export function listeningClip(questionId: string) {
  const accent = manifest[questionId as keyof typeof manifest]?.accent;
  if (accent !== "US" && accent !== "UK" && accent !== "AU" && accent !== "CA") return null;
  return { url: `${import.meta.env.BASE_URL}audio/listening/${questionId}.mp3`, accent } as const;
}
