// Cosmetic timbres shared by live effects and the vault preview.
export function soundVoice(pack: string, shape: OscillatorType, frequency: number) {
  switch (pack) {
    case "sound-arcade": return { type: "square", frequency: frequency * 1.5 } as const;
    case "sound-piano": return { type: "sine", frequency: frequency * .75 } as const;
    case "sound-rain": return { type: "sine", frequency: frequency * .5 } as const;
    default: return { type: shape, frequency };
  }
}
