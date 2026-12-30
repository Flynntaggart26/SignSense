import {mountStudy,type Command} from './study';
import {mountGraphMode} from './graph/graphModeController';
import {mountCameraPanel} from './cameraPanel';
import './tokens.css';
import './graph/graph.css';
import {mountDesk} from './desk';
import {mountStudio} from './studio';
import {mountOffline} from './offline';
import {initUpdater} from './updateUi';

const app=document.querySelector<HTMLElement>('#app')!;
const dispatch:(command:Command)=>void=mountStudy(app);
const {mode}=mountGraphMode(app);
mountCameraPanel(dispatch,mode);
mountDesk(app,dispatch);
mountStudio(app);
mountOffline(app);
initUpdater(app);

export {dispatch};
