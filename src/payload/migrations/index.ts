import * as migration_20261222_091010_initialize_usable from './20261222_091010_initialize_usable';
import * as migration_20261224_004540_project_install_checks from './20261224_004540_project_install_checks';

export const migrations = [
  {
    up: migration_20261222_091010_initialize_usable.up,
    down: migration_20261222_091010_initialize_usable.down,
    name: '20261222_091010_initialize_usable',
  },
  {
    up: migration_20261224_004540_project_install_checks.up,
    down: migration_20261224_004540_project_install_checks.down,
    name: '20261224_004540_project_install_checks'
  },
];
