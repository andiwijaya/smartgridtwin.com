import {evStudy} from './ev.mjs';
import {arunikaStudy, contingencyStudy, sensitivityStudy} from './arunika.mjs';
import {solarStudy, windStudy, hydroStudy, islandStudy} from './energy.mjs';

export const studies = [evStudy, arunikaStudy, solarStudy, windStudy, hydroStudy, contingencyStudy, islandStudy, sensitivityStudy];
