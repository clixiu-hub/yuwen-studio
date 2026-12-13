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

// Enrich Lesson 1 with unitId / lessonType / coverSummary so all lessons share one unified shape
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
      {
        id: 'g3s1-l11',
        ready: false,
        lessonNumber: '11*',
        lessonType: '略读童话',
        title: '一块奶酪',
        titleEn: 'A Piece of Cheese',
        author: '辛勤',
        summaryZh: '蚂蚁队长搬运奶酪的故事（待上传教材第二部分 PDF 后解锁）。',
      },
    ],
  },
];
