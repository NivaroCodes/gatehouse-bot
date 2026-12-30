import { configCommand } from './config.js';
import { initCommand } from './init.js';
import { myappCommand } from './myapp.js';
import { pingCommand } from './ping.js';
import { resetCommand } from './reset.js';
import { setupCommand } from './setup.js';
import { statsCommand } from './stats.js';
import type { SlashCommand } from './types.js';

export const commands: SlashCommand[] = [
  initCommand,
  configCommand,
  setupCommand,
  statsCommand,
  myappCommand,
  resetCommand,
  pingCommand,
];

export type { SlashCommand };
