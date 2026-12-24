import manifest from "../data/listeningAudioManifest.json";

export function listeningClip(questionId: string) {
  const entry = manifest[questionId as keyof typeof manifest];
  const accent = entry?.accent;
  if (accent !== "US" && accent !== "UK" && accent !== "AU" && accent !== "CA") return null;
  return { url: "pending" in entry ? undefined : `${import.meta.env.BASE_URL}audio/listening/${questionId}.mp3`, accent } as const;
}
