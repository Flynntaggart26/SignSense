import {mountTts} from './tts';
import {mountVoiceCommands,type VoiceCommandHandlers} from './voice-commands';
import {mountPdfTranscript,type PdfPage} from './pdf-transcript';
import {mountEquationA11y,type Equation} from './equation-a11y';
import {mountAutoReadPreference} from './preferences';

export interface A11yManager{
  tts:ReturnType<typeof mountTts>;
  voice:ReturnType<typeof mountVoiceCommands>;
  pdf:ReturnType<typeof mountPdfTranscript>;
  equations:ReturnType<typeof mountEquationA11y>;
  autoRead:ReturnType<typeof mountAutoReadPreference>;
  startVoice:()=>void;
  stopVoice:()=>void;
  destroy:()=>void;
}

export function mountA11yManager(root:HTMLElement,handlers:VoiceCommandHandlers={}):A11yManager{
  const tts=mountTts();
  const voice=mountVoiceCommands(handlers);
  const pdf=mountPdfTranscript();
  pdf.setSpeak(tts.speak.bind(tts));
  const equations=mountEquationA11y(tts);
  const autoRead=mountAutoReadPreference();

  const startVoice=()=>voice.start();
  const stopVoice=()=>voice.stop();

  const destroy=()=>{
    tts.stop();
    voice.stop();
    equations.clear();
  };

  return {tts,voice,pdf,equations,autoRead,startVoice,stopVoice,destroy};
}

export function loadPdfPages(pages:{page:number;text:string[]}[]):PdfPage[]{
  return pages.map(p=>({page:p.page,text:p.text.join(' ')}));
}
