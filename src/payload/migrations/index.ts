import * as migration_20261222_091010_initialize_usable from './20261222_091010_initialize_usable';

export const migrations = [
  {
    up: migration_20261222_091010_initialize_usable.up,
    down: migration_20261222_091010_initialize_usable.down,
    name: '20261222_091010_initialize_usable'
  },
];
