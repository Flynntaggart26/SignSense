import {mountStudy, type Command} from './study';import './style.css';
const dispatch: (command:Command)=>void = mountStudy(document.querySelector<HTMLElement>('#app')!);
export {dispatch};
