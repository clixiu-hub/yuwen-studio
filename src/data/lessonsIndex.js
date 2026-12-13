import { lesson1 } from './lesson1';
import { lesson2 } from './lesson2';
import { lesson3 } from './lesson3';
import { lesson4 } from './lesson4';
import { lesson5 } from './lesson5';
import { lesson6 } from './lesson6';
import { lesson7 } from './lesson7';
import { lesson8 } from './lesson8';
import { lesson9 } from './lesson9';
import { lesson10 } from './lesson10';
import { lesson11 } from './lesson11';
import { lesson12 } from './lesson12';
import { lesson13 } from './lesson13';
import { lesson14 } from './lesson14';
import { lesson15 } from './lesson15';
import { lesson16 } from './lesson16';
import { lesson17 } from './lesson17';
import { lesson18 } from './lesson18';
import { lesson19 } from './lesson19';
import { lesson20 } from './lesson20';
import { lesson21 } from './lesson21';
import { lesson22 } from './lesson22';
import { lesson23 } from './lesson23';
import { lesson24 } from './lesson24';
import { lesson25 } from './lesson25';
import { lesson26 } from './lesson26';
import { lesson27 } from './lesson27';

// Enrich Lesson 1 with unitId / lessonType / coverSummary so all 27 lessons share one unified shape
const enrichedLesson1 = {
  ...lesson1,
  unitId: 'unit-1',
  lessonType: '精读课文',
  coverSummaryZh: '不同民族的小朋友在粗壮的大青树下读书、跳孔雀舞、与山林小动物做朋友。',
  coverSummaryEn: 'Children of five ethnic groups read aloud, dance, and play beneath a giant banyan tree.',
};

export const LESSONS_BY_ID = {
  [enrichedLesson1.id]: enrichedLesson1,
  [lesson2.id]: lesson2,
  [lesson3.id]: lesson3,
  [lesson4.id]: lesson4,
  [lesson5.id]: lesson5,
  [lesson6.id]: lesson6,
  [lesson7.id]: lesson7,
  [lesson8.id]: lesson8,
  [lesson9.id]: lesson9,
  [lesson10.id]: lesson10,
  [lesson11.id]: lesson11,
  [lesson12.id]: lesson12,
  [lesson13.id]: lesson13,
  [lesson14.id]: lesson14,
  [lesson15.id]: lesson15,
  [lesson16.id]: lesson16,
  [lesson17.id]: lesson17,
  [lesson18.id]: lesson18,
  [lesson19.id]: lesson19,
  [lesson20.id]: lesson20,
  [lesson21.id]: lesson21,
  [lesson22.id]: lesson22,
  [lesson23.id]: lesson23,
  [lesson24.id]: lesson24,
  [lesson25.id]: lesson25,
  [lesson26.id]: lesson26,
  [lesson27.id]: lesson27,
};

export const READY_LESSON_IDS = [
  enrichedLesson1.id,
  lesson2.id,
  lesson3.id,
  lesson4.id,
  lesson5.id,
  lesson6.id,
  lesson7.id,
  lesson8.id,
  lesson9.id,
  lesson10.id,
  lesson11.id,
  lesson12.id,
  lesson13.id,
  lesson14.id,
  lesson15.id,
  lesson16.id,
  lesson17.id,
  lesson18.id,
  lesson19.id,
  lesson20.id,
  lesson21.id,
  lesson22.id,
  lesson23.id,
  lesson24.id,
  lesson25.id,
  lesson26.id,
  lesson27.id,
];

export const COURSE_UNITS = [
  {
    id: 'unit-1',
    unitNumber: '第一单元',
    themeZh: '美丽的校园',
    themeEn: 'Wonderful School Days',
    goalZh: '阅读时，关注有新鲜感的词语和句子。',
    lessons: [
      { id: 'g3s1-l1', ready: true },
      { id: 'g3s1-l2', ready: true },
      { id: 'g3s1-l3', ready: true },
    ],
  },
  {
    id: 'unit-2',
    unitNumber: '第二单元',
    themeZh: '金秋时节',
    themeEn: 'Golden Autumn',
    goalZh: '运用多种方法理解难懂的词语，感受秋天的诗意与色彩。',
    lessons: [
      { id: 'g3s1-l4', ready: true },
      { id: 'g3s1-l5', ready: true },
      { id: 'g3s1-l6', ready: true },
      { id: 'g3s1-l7', ready: true },
    ],
  },
  {
    id: 'unit-3',
    unitNumber: '第三单元',
    themeZh: '奇妙的童话王国',
    themeEn: 'Magical Fairy Tales',
    goalZh: '感受童话丰富的想象，试着自己编童话。',
    lessons: [
      { id: 'g3s1-l8', ready: true },
      { id: 'g3s1-l9', ready: true },
      { id: 'g3s1-l10', ready: true },
      { id: 'g3s1-l11', ready: true },
    ],
  },
  {
    id: 'unit-4',
    unitNumber: '第四单元',
    themeZh: '预测与想象',
    themeEn: 'Story Predictions & Wonder',
    goalZh: '一边读一边预测，顺着故事情节去猜想，尝试续编故事。',
    lessons: [
      { id: 'g3s1-l12', ready: true },
      { id: 'g3s1-l13', ready: true },
      { id: 'g3s1-l14', ready: true },
    ],
  },
  {
    id: 'unit-5',
    unitNumber: '第五单元',
    themeZh: '留心观察',
    themeEn: 'Eyes That Notice Beauty',
    goalZh: '体会作者是怎样留心观察周围事物的，发现平凡中的惊喜。',
    lessons: [
      { id: 'g3s1-l15', ready: true },
      { id: 'g3s1-l16', ready: true },
    ],
  },
  {
    id: 'unit-6',
    unitNumber: '第六单元',
    themeZh: '祖国河山',
    themeEn: 'Majestic Landscapes',
    goalZh: '借助关键语句理解一段话的意思，感受壮丽多姿的山川海岛。',
    lessons: [
      { id: 'g3s1-l17', ready: true },
      { id: 'g3s1-l18', ready: true },
      { id: 'g3s1-l19', ready: true },
      { id: 'g3s1-l20', ready: true },
    ],
  },
  {
    id: 'unit-7',
    unitNumber: '第七单元',
    themeZh: '我与自然',
    themeEn: 'Nature & Me',
    goalZh: '感受课文生动的语言，积累喜欢的语句，倾听大自然的美妙奥秘。',
    lessons: [
      { id: 'g3s1-l21', ready: true },
      { id: 'g3s1-l22', ready: true },
      { id: 'g3s1-l23', ready: true },
    ],
  },
  {
    id: 'unit-8',
    unitNumber: '第八单元',
    themeZh: '美好品质',
    themeEn: 'Courage, Honesty & Kindness',
    goalZh: '学习带着问题默读，初识文言文，感受人物闪闪发光的美好品质。',
    lessons: [
      { id: 'g3s1-l24', ready: true },
      { id: 'g3s1-l25', ready: true },
      { id: 'g3s1-l26', ready: true },
      { id: 'g3s1-l27', ready: true },
    ],
  },
];
