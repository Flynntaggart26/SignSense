export {mountA11yManager} from './a11y-manager';
export type {A11yManager} from './a11y-manager';
export {mountTts,type TtsCancelEvent,type TtsCatalogEvent,type TtsDoneEvent,type TtsEvent,type TtsHandle,type TtsNoticeEvent,type TtsProgressEvent,type TtsSpeakOptions,type TtsState,type TtsVoice} from './tts';
export {mountAutoReadPreference,type AutoReadPreference} from './preferences';
export {NEURAL_VOICES,neuralLanguageLabel,splitTextIntoChunks,type NeuralVoiceDefinition} from './voices';
export {mountVoiceCommands,type VoiceCommand,type VoiceCommandHandlers} from './voice-commands';
export {mountPdfTranscript,type PdfPage} from './pdf-transcript';
export {mountEquationA11y,type Equation} from './equation-a11y';
import type {A11yManager} from './a11y-manager';

let a11yInstance:A11yManager|undefined;
export function getA11y():A11yManager|undefined{return a11yInstance;}
export function setA11y(instance:A11yManager){a11yInstance=instance;}
