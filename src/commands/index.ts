import type { Command } from '../types/Command';
import { frame } from './Frame';
import { help } from './Help';
import { info } from './Info';
import { load } from './Load';
import { map } from './Map';
import { mode } from './Mode';
import { save } from './Save';
import { settings } from './Settings';

export const commands: Command[] = [
  frame,
  help,
  info,
  load,
  map,
  mode,
  save,
  settings,
];
