import { create } from 'zustand';

export const frequencies = {
  carrier_hz: { label: 'Carrier', min: 0.01, max: 40000 },
  beat_hz: { label: 'Beat', min: 0.01, max: 240 },
};
export type Frequency = keyof typeof frequencies;
export type FrequencyAction = { parameter: Frequency; value: number } | { parameter: 'auto' };
export const useManualFrequency = create<Partial<Record<Frequency,number>>>(() => ({}));

// Whisper may spell a number out, especially for short commands like "ten hertz".
function spokenNumber(text: string): number {
  if (/^\d+(?:\.\d+)?$/.test(text)) return Number(text);
  const units = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
  const tens = ['twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'];
  const under100 = (s: string) => {
    if (units.includes(s)) return units.indexOf(s);
    const [t,u,...rest] = s.split(' ');
    if (!tens.includes(t) || rest.length || (u && !(units.indexOf(u)>0 && units.indexOf(u)<10))) return NaN;
    return (tens.indexOf(t)+2)*10 + (u ? units.indexOf(u) : 0);
  };
  const [whole, fraction, ...extra] = text.replace(/-/g,' ').split(' point ');
  const hundreds = /^(one|two|three|four|five|six|seven|eight|nine) hundred(?: (?:and )?(.+))?$/.exec(whole);
  const n = hundreds ? units.indexOf(hundreds[1])*100 + (hundreds[2] ? under100(hundreds[2]) : 0) : under100(whole);
  if (!fraction) return n;
  const digits = fraction.split(' ').map(w => units.indexOf(w));
  return !extra.length && digits.every(d => d>=0 && d<10) ? n + Number('0.'+digits.join('')) : NaN;
}

export function frequencyCommand(input: string): FrequencyAction | string | null {
  const q = input.toLowerCase().trim().replace(/[.!?]+$/, '').replace(/^(?:(?:please|can you|could you|would you)\s+)+/, '').replace(/[, ]+please$/, '');
  if (/^(?:resume|restore|reset to|return to|switch to|use) (?:the )?(?:adaptive|automatic|auto)(?: tuning| mode| frequencies)?$/.test(q)) return {parameter:'auto'};
  const command = /^(?:set|change|tune|adjust|raise|lower|turn|switch)\s+(?:the |my )?(?:(binaural beat|beat|carrier|tone|frequency)(?: frequency)?)(?:\s+(?:up|down))?(?:\s+to)?\s+(\d+(?:\.\d+)?|[a-z][a-z -]*?)\s*(?:hz|hertz)?$/.exec(q);
  if (!command) return null;
  const value = spokenNumber(command[2].trim());
  if (!Number.isFinite(value)) return 'What target in hertz would you like for the beat or carrier?';
  if (command[1] === 'frequency') return 'Which frequency? Say “set the carrier to 240 hertz” or “set the beat to 10 hertz.”';
  return {parameter:command[1].includes('beat') ? 'beat_hz' : 'carrier_hz', value};
}
