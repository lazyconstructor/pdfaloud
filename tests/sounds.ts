import { KokoroTTS } from "kokoro-js";
import { toSpoken } from "../src/speech/spoken.ts";
import { refuseTooLong, speakWhole } from "../src/speech/whole.ts";

/** The sounds the voice knows. Its tokenizer silently drops everything else. */
const KNOWN = `$;:,.!?—…"()“” ̃ʣʥʦʨᵝꭧAIOQSTWYᵊabcdefhijklmnopqrstuvwxyzɑɐɒæβɔɕçɖðʤəɚɛɜɟɡɥɨɪʝɯɰŋɳɲɴøɸθœɹɾɻʁɽʂʃʈʧʊʋʌɣɤχʎʒʔˈˌːʰʲ↓→↗↘ᵻ`;

let caught = "";
const tokenizer = (sounds: string) => {
  caught = [...sounds].filter((sound) => KNOWN.includes(sound)).join("");
  return { input_ids: { dims: [1, caught.length + 2] } };
};
const model = async () => ({ waveform: { data: new Float32Array(1).fill(0.5) } });
const voice = new KokoroTTS(model as never, tokenizer as never);

/** The exact sounds that kokoro-js makes from a text, from its own code, without the 90 MB model. */
export async function soundsOf(text: string): Promise<string> {
  await voice.generate(text);
  return caught;
}

const limited = new KokoroTTS(model as never, tokenizer as never);
refuseTooLong(limited);

/** The sounds of a sentence as the app speaks it: one entry for each part it was cut into. */
export async function soundsInApp(sentence: string): Promise<string[]> {
  const parts: string[] = [];
  await speakWhole(toSpoken(sentence), async (part) => {
    const { audio, sampling_rate: rate } = await limited.generate(part);
    parts.push(caught);
    return { audio, rate };
  });
  return parts;
}
