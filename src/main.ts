import {mountStudy,type Command} from './study';
import {mountGraphMode} from './graph/graphModeController';
import {mountCameraPanel} from './cameraPanel';
import './tokens.css';
import './graph/graph.css';
import {mountDesk} from './desk';
import {mountStudio} from './studio';
import './prism.css';
import './display.css';
import './a11y/a11y.css';
import './design.css';
import {mountOffline} from './offline';
import {initUpdater} from './updateUi';
import {mountA11yUi} from './a11yPanel';

const app=document.querySelector<HTMLElement>('#app')!;
const dispatch:(command:Command)=>void=mountStudy(app);
const {mode}=mountGraphMode(app);
mountCameraPanel(dispatch,mode);
const a11y=mountA11yUi(app);
mountDesk(app,dispatch);
mountStudio(app);
mountOffline(app);
initUpdater(app);

export {dispatch,a11y};
