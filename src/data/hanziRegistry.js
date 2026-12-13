import { HANZI_DATA } from './hanziData';
import { HANZI_DATA_LESSON2 } from './hanziData_lesson2';
import { HANZI_DATA_LESSON4 } from './hanziData_lesson4';
import { HANZI_DATA_LESSON5 } from './hanziData_lesson5';
import { HANZI_DATA_LESSON6 } from './hanziData_lesson6';
import { HANZI_DATA_LESSON8 } from './hanziData_lesson8';
import { HANZI_DATA_LESSON10 } from './hanziData_lesson10';

export const ALL_HANZI_DATA = {
  ...HANZI_DATA,
  ...HANZI_DATA_LESSON2,
  ...HANZI_DATA_LESSON4,
  ...HANZI_DATA_LESSON5,
  ...HANZI_DATA_LESSON6,
  ...HANZI_DATA_LESSON8,
  ...HANZI_DATA_LESSON10,
};
