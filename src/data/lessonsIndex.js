import { lesson1 } from './lesson1';
import { lesson2 } from './lesson2';
import { lesson3 } from './lesson3';
import { lesson4 } from './lesson4';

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
};

export const READY_LESSON_IDS = [
  enrichedLesson1.id,
  lesson2.id,
  lesson3.id,
  lesson4.id,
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
      {
        id: 'g3s1-l5',
        ready: false,
        lessonNumber: '5',
        lessonType: '精读课文',
        title: '铺满金色巴掌的水泥道',
        titleEn: 'The Cement Path Covered in Golden Palms',
        author: '张秋生',
        summaryZh: '秋雨初晴，梧桐树落叶像一个个金色小巴掌贴在水泥道上。',
      },
      {
        id: 'g3s1-l6',
        ready: false,
        lessonNumber: '6',
        lessonType: '精读课文',
        title: '秋天的雨',
        titleEn: 'Autumn Rain',
        author: '陶金鸿',
        summaryZh: '秋雨是一把钥匙、一盒五彩缤纷的颜料、一曲丰收欢乐的歌。',
      },
      {
        id: 'g3s1-l7',
        ready: false,
        lessonNumber: '7*',
        lessonType: '略读现代诗',
        title: '听听，秋的声音',
        titleEn: 'Listen to the Sounds of Autumn',
        author: '毕国瑛',
        summaryZh: '大树抖手臂、蟋蟀振翅膀、大雁撒叮咛——走进秋天的音乐厅。',
      },
    ],
  },
  {
    id: 'unit-3',
    unitNumber: '第三单元',
    themeZh: '奇妙的童话王国',
    themeEn: 'Magical Fairy Tales',
    goalZh: '感受童话丰富的想象，试着自己编童话。',
    lessons: [
      {
        id: 'g3s1-l8',
        ready: false,
        lessonNumber: '8',
        lessonType: '精读童话',
        title: '卖火柴的小女孩',
        titleEn: 'The Little Match Girl',
        author: '安徒生（丹麦）',
        summaryZh: '大年夜五次擦燃火柴，感受小女孩对温暖、亲情与幸福的向往。',
      },
      {
        id: 'g3s1-l9',
        ready: false,
        lessonNumber: '9*',
        lessonType: '略读童话',
        title: '那一定会很好',
        titleEn: 'That Would Be Wonderful',
        author: '流火',
        summaryZh: '一粒种子变成大树、手推车、椅子和阳台木地板的温暖旅程。',
      },
      {
        id: 'g3s1-l10',
        ready: false,
        lessonNumber: '10',
        lessonType: '科普童话',
        title: '在牛肚子里旅行',
        titleEn: 'A Journey Inside a Cow’s Belly',
        author: '张之路',
        summaryZh: '两只小蟋蟀惊险又有趣的反刍大冒险，见证真挚的友谊。',
      },
    ],
  },
];
