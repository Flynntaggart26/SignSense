import type {Kind} from './events';

export const catalog: Record<Kind, {title: string; pattern: number[]; color: string; liveEligible: boolean}> = {
  bell: {title: 'Possible doorbell', pattern: [150, 120, 150], color: '#1556a3', liveEligible: false},
  knock: {title: 'Possible knock', pattern: [90, 110, 90, 110, 90], color: '#69379b', liveEligible: false},
  phone: {title: 'Possible phone ring', pattern: [300, 180, 300], color: '#00665c', liveEligible: false},
  alarm: {title: 'Possible alarm sound', pattern: [180, 90, 180, 90, 180, 90, 180], color: '#8b1a22', liveEligible: false},
  personal: {title: 'Possible match', pattern: [400, 150, 100], color: '#885000', liveEligible: false},
};
